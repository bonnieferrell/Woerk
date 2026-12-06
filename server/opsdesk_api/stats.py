"""Aggregates for the dashboard, computed in SQL rather than by loading every row."""

from __future__ import annotations

import sqlite3
from typing import Any

from .money import from_cents
from .tickets import serialize_ticket
from .validation import ORDER_STATUSES, PRIORITIES, TICKET_STATUSES

OPEN_STATUSES = ("open", "in_progress", "waiting")


def _counts(
    conn: sqlite3.Connection, table: str, column: str, keys: tuple[str, ...]
) -> dict[str, int]:
    counts = dict.fromkeys(keys, 0)
    rows = conn.execute(f"SELECT {column} AS k, COUNT(*) AS n FROM {table} GROUP BY {column}")  # noqa: S608 - constants
    for row in rows:
        counts[row["k"]] = row["n"]
    return counts


def dashboard_stats(conn: sqlite3.Connection, recent: int = 5) -> dict[str, Any]:
    placeholders = ",".join("?" * len(OPEN_STATUSES))
    urgent_open = conn.execute(
        f"SELECT COUNT(*) FROM tickets WHERE priority = 'urgent' AND status IN ({placeholders})",  # noqa: S608
        OPEN_STATUSES,
    ).fetchone()[0]
    unassigned_open = conn.execute(
        f"SELECT COUNT(*) FROM tickets WHERE assignee IS NULL AND status IN ({placeholders})",  # noqa: S608
        OPEN_STATUSES,
    ).fetchone()[0]
    revenue_cents = conn.execute(
        "SELECT COALESCE(SUM(total_cents), 0) FROM orders WHERE status != 'cancelled'"
    ).fetchone()[0]
    recent_rows = conn.execute(
        "SELECT * FROM tickets ORDER BY updated_at DESC, id DESC LIMIT ?", (recent,)
    ).fetchall()
    by_status = _counts(conn, "tickets", "status", TICKET_STATUSES)
    order_counts = _counts(conn, "orders", "status", ORDER_STATUSES)
    return {
        "tickets": {
            "total": sum(by_status.values()),
            "byStatus": by_status,
            "byPriority": _counts(conn, "tickets", "priority", PRIORITIES),
            "urgentOpen": urgent_open,
            "unassignedOpen": unassigned_open,
        },
        "orders": {
            "total": sum(order_counts.values()),
            "byStatus": order_counts,
            "revenue": from_cents(revenue_cents),
        },
        "recentTickets": [serialize_ticket(row) for row in recent_rows],
    }
