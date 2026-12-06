"""Ticket storage, including the audit trail and comments."""

from __future__ import annotations

import sqlite3
from typing import Any

from .db import next_id, transaction, utc_now
from .errors import InvalidRequestError, NotFoundError
from .orders import order_exists
from .pagination import Page, escape_like
from .validation import TicketCreate, TicketQuery, TicketUpdate

# Sorting by priority or status follows their meaning, not the alphabet:
# priority ascends low -> urgent (so "-priority" lists urgent first) and
# status follows the workflow, open -> closed.
_PRIORITY_RANK = (
    "CASE priority WHEN 'low' THEN 0 WHEN 'medium' THEN 1 WHEN 'high' THEN 2 ELSE 3 END"
)
_STATUS_RANK = (
    "CASE status WHEN 'open' THEN 0 WHEN 'in_progress' THEN 1 WHEN 'waiting' THEN 2 "
    "WHEN 'resolved' THEN 3 ELSE 4 END"
)
# Whitelisted ORDER BY expressions: user input never reaches the SQL text.
_SORT_COLUMNS = {
    "updatedAt": "updated_at",
    "createdAt": "created_at",
    "priority": _PRIORITY_RANK,
    "status": _STATUS_RANK,
    "subject": "subject COLLATE NOCASE",
    "id": "CAST(SUBSTR(id, 5) AS INTEGER)",
}


def serialize_ticket(row: sqlite3.Row) -> dict[str, Any]:
    return {
        "id": row["id"],
        "subject": row["subject"],
        "description": row["description"],
        "status": row["status"],
        "priority": row["priority"],
        "assignee": row["assignee"],
        "linkedOrderId": row["linked_order_id"],
        "createdAt": row["created_at"],
        "updatedAt": row["updated_at"],
    }


def _ticket_row(conn: sqlite3.Connection, ticket_id: str) -> sqlite3.Row:
    row = conn.execute("SELECT * FROM tickets WHERE id = ?", (ticket_id,)).fetchone()
    if row is None:
        raise NotFoundError(f"Ticket {ticket_id} not found.")
    result: sqlite3.Row = row
    return result


def get_ticket(conn: sqlite3.Connection, ticket_id: str) -> dict[str, Any]:
    return serialize_ticket(_ticket_row(conn, ticket_id))


def _record(
    conn: sqlite3.Connection,
    ticket_id: str,
    actor_id: int | None,
    kind: str,
    from_value: str | None,
    to_value: str | None,
    at: str,
) -> None:
    conn.execute(
        "INSERT INTO ticket_events (ticket_id, actor_id, kind, from_value, to_value, created_at) "
        "VALUES (?, ?, ?, ?, ?, ?)",
        (ticket_id, actor_id, kind, from_value, to_value, at),
    )


def list_tickets(conn: sqlite3.Connection, query: TicketQuery) -> Page:
    where: list[str] = []
    params: list[Any] = []
    if query.status:
        where.append(f"status IN ({','.join('?' * len(query.status))})")
        params.extend(query.status)
    if query.priority:
        where.append(f"priority IN ({','.join('?' * len(query.priority))})")
        params.extend(query.priority)
    if query.assignee is not None:
        if query.assignee.strip():
            where.append("assignee = ? COLLATE NOCASE")
            params.append(query.assignee.strip())
        else:
            where.append("assignee IS NULL")  # ?assignee= means "unassigned"
    if query.linked_order_id:
        where.append("linked_order_id = ?")
        params.append(query.linked_order_id)
    if query.q.strip():
        like = f"%{escape_like(query.q.strip())}%"
        where.append(
            "(subject LIKE ? ESCAPE '\\' OR id LIKE ? ESCAPE '\\' OR assignee LIKE ? ESCAPE '\\')"
        )
        params.extend([like, like, like])
    clause = f"WHERE {' AND '.join(where)}" if where else ""

    descending = query.sort.startswith("-")
    column = _SORT_COLUMNS[query.sort.lstrip("-")]
    direction = "DESC" if descending else "ASC"
    # id as a tie-breaker keeps pages stable when sort values are equal.
    order_by = f"{column} {direction}, CAST(SUBSTR(id, 5) AS INTEGER) {direction}"

    total = conn.execute(f"SELECT COUNT(*) FROM tickets {clause}", params).fetchone()[0]  # noqa: S608
    rows = conn.execute(
        f"SELECT * FROM tickets {clause} ORDER BY {order_by} LIMIT ? OFFSET ?",  # noqa: S608
        [*params, query.page_size, (query.page - 1) * query.page_size],
    ).fetchall()
    return Page(
        items=[serialize_ticket(row) for row in rows],
        page=query.page,
        page_size=query.page_size,
        total=total,
    )


def create_ticket(
    conn: sqlite3.Connection, data: TicketCreate, actor_id: int | None
) -> dict[str, Any]:
    if data.linked_order_id is not None and not order_exists(conn, data.linked_order_id):
        raise InvalidRequestError(
            f"Linked order {data.linked_order_id} does not exist.",
            details=[{"field": "linkedOrderId", "message": "unknown order"}],
        )
    now = utc_now()
    with transaction(conn):
        ticket_id = next_id(conn, "ticket", "TCK")
        conn.execute(
            "INSERT INTO tickets (id, subject, description, status, priority, assignee, "
            "linked_order_id, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
            (
                ticket_id,
                data.subject,
                data.description,
                data.status,
                data.priority,
                data.assignee,
                data.linked_order_id,
                now,
                now,
            ),
        )
        _record(conn, ticket_id, actor_id, "created", None, data.status, now)
    return get_ticket(conn, ticket_id)


_TRACKED = {
    "status": "status_changed",
    "priority": "priority_changed",
    "assignee": "assignee_changed",
}


def update_ticket(
    conn: sqlite3.Connection, ticket_id: str, data: TicketUpdate, actor_id: int | None
) -> dict[str, Any]:
    now = utc_now()
    with transaction(conn):
        current = _ticket_row(conn, ticket_id)
        changes = {
            name: getattr(data, name)
            for name in data.model_fields_set
            if getattr(data, name) != current[name]
        }
        if changes:
            assignments = ", ".join(f"{name} = ?" for name in changes)
            conn.execute(
                f"UPDATE tickets SET {assignments}, updated_at = ? WHERE id = ?",  # noqa: S608 - names come from the model
                [*changes.values(), now, ticket_id],
            )
            for name, value in changes.items():
                if name in _TRACKED:
                    _record(conn, ticket_id, actor_id, _TRACKED[name], current[name], value, now)
    return get_ticket(conn, ticket_id)


def bulk_update_status(
    conn: sqlite3.Connection, ticket_ids: list[str], status: str, actor_id: int | None
) -> list[dict[str, Any]]:
    """Set one status on many tickets. All-or-nothing: unknown ids change nothing."""
    unique_ids = list(dict.fromkeys(ticket_ids))
    placeholders = ",".join("?" * len(unique_ids))
    now = utc_now()
    with transaction(conn):
        rows = conn.execute(
            f"SELECT id, status FROM tickets WHERE id IN ({placeholders})",  # noqa: S608
            unique_ids,
        ).fetchall()
        found = {row["id"]: row["status"] for row in rows}
        missing = [ticket_id for ticket_id in unique_ids if ticket_id not in found]
        if missing:
            raise NotFoundError(
                f"Ticket(s) not found: {', '.join(missing)}",
                details=[{"field": "ids", "message": f"unknown: {', '.join(missing)}"}],
            )
        changed = [ticket_id for ticket_id in unique_ids if found[ticket_id] != status]
        for ticket_id in changed:
            conn.execute(
                "UPDATE tickets SET status = ?, updated_at = ? WHERE id = ?",
                (status, now, ticket_id),
            )
            _record(conn, ticket_id, actor_id, "status_changed", found[ticket_id], status, now)
    result = conn.execute(
        f"SELECT * FROM tickets WHERE id IN ({placeholders})",  # noqa: S608
        unique_ids,
    ).fetchall()
    by_id = {row["id"]: serialize_ticket(row) for row in result}
    return [by_id[ticket_id] for ticket_id in unique_ids]


def delete_ticket(conn: sqlite3.Connection, ticket_id: str) -> None:
    with transaction(conn):
        cursor = conn.execute("DELETE FROM tickets WHERE id = ?", (ticket_id,))
        if cursor.rowcount == 0:
            raise NotFoundError(f"Ticket {ticket_id} not found.")


def list_comments(conn: sqlite3.Connection, ticket_id: str) -> list[dict[str, Any]]:
    _ticket_row(conn, ticket_id)
    rows = conn.execute(
        "SELECT c.id, c.body, c.created_at, u.id AS author_id, u.name AS author_name "
        "FROM ticket_comments c LEFT JOIN users u ON u.id = c.author_id "
        "WHERE c.ticket_id = ? ORDER BY c.created_at, c.id",
        (ticket_id,),
    ).fetchall()
    return [_serialize_comment(row) for row in rows]


def _serialize_comment(row: sqlite3.Row) -> dict[str, Any]:
    return {
        "id": row["id"],
        "body": row["body"],
        "createdAt": row["created_at"],
        "author": (
            {"id": row["author_id"], "name": row["author_name"]}
            if row["author_id"] is not None
            else None
        ),
    }


def add_comment(
    conn: sqlite3.Connection, ticket_id: str, body: str, author_id: int | None
) -> dict[str, Any]:
    now = utc_now()
    with transaction(conn):
        _ticket_row(conn, ticket_id)
        cursor = conn.execute(
            "INSERT INTO ticket_comments (ticket_id, author_id, body, created_at) "
            "VALUES (?, ?, ?, ?)",
            (ticket_id, author_id, body, now),
        )
        conn.execute("UPDATE tickets SET updated_at = ? WHERE id = ?", (now, ticket_id))
        _record(conn, ticket_id, author_id, "commented", None, None, now)
    row = conn.execute(
        "SELECT c.id, c.body, c.created_at, u.id AS author_id, u.name AS author_name "
        "FROM ticket_comments c LEFT JOIN users u ON u.id = c.author_id WHERE c.id = ?",
        (cursor.lastrowid,),
    ).fetchone()
    return _serialize_comment(row)


def list_events(conn: sqlite3.Connection, ticket_id: str) -> list[dict[str, Any]]:
    _ticket_row(conn, ticket_id)
    rows = conn.execute(
        "SELECT e.id, e.kind, e.from_value, e.to_value, e.created_at, "
        "u.id AS actor_id, u.name AS actor_name "
        "FROM ticket_events e LEFT JOIN users u ON u.id = e.actor_id "
        "WHERE e.ticket_id = ? ORDER BY e.id",
        (ticket_id,),
    ).fetchall()
    return [
        {
            "id": row["id"],
            "kind": row["kind"],
            "from": row["from_value"],
            "to": row["to_value"],
            "createdAt": row["created_at"],
            "actor": (
                {"id": row["actor_id"], "name": row["actor_name"]}
                if row["actor_id"] is not None
                else None
            ),
        }
        for row in rows
    ]
