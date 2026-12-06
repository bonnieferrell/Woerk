"""Order storage."""

from __future__ import annotations

import sqlite3
from typing import Any

from .db import next_id, transaction, utc_now
from .errors import NotFoundError
from .money import from_cents, to_cents
from .pagination import Page, escape_like
from .validation import OrderCreate, OrderQuery


def _items_by_order(
    conn: sqlite3.Connection, order_ids: list[str]
) -> dict[str, list[dict[str, Any]]]:
    result: dict[str, list[dict[str, Any]]] = {order_id: [] for order_id in order_ids}
    if not order_ids:
        return result
    placeholders = ",".join("?" * len(order_ids))
    rows = conn.execute(
        f"SELECT * FROM order_items WHERE order_id IN ({placeholders}) "  # noqa: S608 - placeholders only
        "ORDER BY order_id, position",
        order_ids,
    ).fetchall()
    for row in rows:
        result[row["order_id"]].append(
            {
                "sku": row["sku"],
                "name": row["name"],
                "quantity": row["quantity"],
                "price": from_cents(row["price_cents"]),
            }
        )
    return result


def _serialize(row: sqlite3.Row, items: list[dict[str, Any]]) -> dict[str, Any]:
    return {
        "id": row["id"],
        "customerName": row["customer_name"],
        "customerEmail": row["customer_email"],
        "status": row["status"],
        "total": from_cents(row["total_cents"]),
        "createdAt": row["created_at"],
        "items": items,
    }


def get_order(conn: sqlite3.Connection, order_id: str) -> dict[str, Any]:
    row = conn.execute("SELECT * FROM orders WHERE id = ?", (order_id,)).fetchone()
    if row is None:
        raise NotFoundError(f"Order {order_id} not found.")
    return _serialize(row, _items_by_order(conn, [order_id])[order_id])


def order_exists(conn: sqlite3.Connection, order_id: str) -> bool:
    return conn.execute("SELECT 1 FROM orders WHERE id = ?", (order_id,)).fetchone() is not None


def list_orders(conn: sqlite3.Connection, query: OrderQuery) -> Page:
    where: list[str] = []
    params: list[Any] = []
    if query.status:
        where.append(f"status IN ({','.join('?' * len(query.status))})")
        params.extend(query.status)
    if query.q.strip():
        like = f"%{escape_like(query.q.strip())}%"
        where.append(
            "(id LIKE ? ESCAPE '\\' OR customer_name LIKE ? ESCAPE '\\' "
            "OR customer_email LIKE ? ESCAPE '\\')"
        )
        params.extend([like, like, like])
    clause = f"WHERE {' AND '.join(where)}" if where else ""
    total = conn.execute(f"SELECT COUNT(*) FROM orders {clause}", params).fetchone()[0]  # noqa: S608
    rows = conn.execute(
        f"SELECT * FROM orders {clause} ORDER BY created_at DESC, id DESC LIMIT ? OFFSET ?",  # noqa: S608
        [*params, query.page_size, (query.page - 1) * query.page_size],
    ).fetchall()
    items = _items_by_order(conn, [row["id"] for row in rows])
    return Page(
        items=[_serialize(row, items[row["id"]]) for row in rows],
        page=query.page,
        page_size=query.page_size,
        total=total,
    )


def create_order(conn: sqlite3.Connection, data: OrderCreate) -> dict[str, Any]:
    # The total is always computed here from the lines, never taken from the client.
    lines = [(item, to_cents(item.price)) for item in data.items]
    total_cents = sum(price_cents * item.quantity for item, price_cents in lines)
    with transaction(conn):
        order_id = next_id(conn, "order", "ORD")
        conn.execute(
            "INSERT INTO orders "
            "(id, customer_name, customer_email, status, total_cents, created_at) "
            "VALUES (?, ?, ?, ?, ?, ?)",
            (
                order_id,
                data.customer_name,
                data.customer_email,
                data.status,
                total_cents,
                utc_now(),
            ),
        )
        conn.executemany(
            "INSERT INTO order_items (order_id, position, sku, name, quantity, price_cents) "
            "VALUES (?, ?, ?, ?, ?, ?)",
            [
                (order_id, position, item.sku, item.name, item.quantity, price_cents)
                for position, (item, price_cents) in enumerate(lines)
            ],
        )
    return get_order(conn, order_id)


def update_order_status(conn: sqlite3.Connection, order_id: str, status: str) -> dict[str, Any]:
    with transaction(conn):
        cursor = conn.execute("UPDATE orders SET status = ? WHERE id = ?", (status, order_id))
        if cursor.rowcount == 0:
            raise NotFoundError(f"Order {order_id} not found.")
    return get_order(conn, order_id)
