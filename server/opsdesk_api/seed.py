"""Demo data: `flask --app opsdesk_api seed`. Deterministic for a given seed."""

from __future__ import annotations

import random
import secrets
import sqlite3
from datetime import UTC, datetime, timedelta

import click
from flask.cli import with_appcontext

from .db import get_db, init_schema, transaction
from .orders import create_order
from .tickets import add_comment, create_ticket, update_ticket
from .users import create_user
from .validation import (
    ORDER_STATUSES,
    PRIORITIES,
    TICKET_STATUSES,
    OrderCreate,
    OrderItemIn,
    TicketCreate,
    TicketUpdate,
)

FIRST_NAMES = ("Amara", "Ben", "Chen", "Dalia", "Eitan", "Fatima", "Gus", "Hana", "Ivo", "Jun")
LAST_NAMES = ("Okafor", "Lindqvist", "Wei", "Haddad", "Cohen", "Ndiaye", "Moreno", "Sato")
PRODUCTS = (
    ("SKU-1001", "Wireless Mouse", 18.5),
    ("SKU-1002", "Mechanical Keyboard", 64.0),
    ("SKU-1003", "USB-C Hub", 32.75),
    ("SKU-1004", "27in Monitor", 249.99),
    ("SKU-1005", "Laptop Stand", 29.0),
    ("SKU-1006", "Noise-cancelling Headphones", 129.0),
)
SUBJECTS = (
    "Order arrived damaged",
    "Wrong item shipped",
    "Refund not received",
    "Cannot track shipment",
    "Billing address change",
    "Duplicate charge on card",
    "Missing item from order",
    "Request to cancel order",
    "Warranty claim",
    "Delivery delayed past estimate",
)
COMMENTS = (
    "Asked the customer for photos of the damage.",
    "Contacted the courier; awaiting their reply.",
    "Refund issued, should appear within 5 working days.",
    "Customer confirmed the replacement arrived.",
    "Escalated to the warehouse team.",
)
AGENTS = (("Dalia Haddad", "dalia@opsdesk.example"), ("Gus Moreno", "gus@opsdesk.example"))


def _stamp(when: datetime) -> str:
    return when.isoformat(timespec="milliseconds").replace("+00:00", "Z")


def _backdate_order(conn: sqlite3.Connection, order_id: str, created: datetime) -> None:
    with transaction(conn):
        conn.execute("UPDATE orders SET created_at = ? WHERE id = ?", (_stamp(created), order_id))


def _backdate_ticket(
    conn: sqlite3.Connection, ticket_id: str, created: datetime, updated: datetime
) -> None:
    """Spread a seeded ticket's timeline over the past instead of "just now"."""
    with transaction(conn):
        conn.execute(
            "UPDATE tickets SET created_at = ?, updated_at = ? WHERE id = ?",
            (_stamp(created), _stamp(updated), ticket_id),
        )
        conn.execute(
            "UPDATE ticket_events SET created_at = CASE kind WHEN 'created' THEN ? ELSE ? END "
            "WHERE ticket_id = ?",
            (_stamp(created), _stamp(updated), ticket_id),
        )
        conn.execute(
            "UPDATE ticket_comments SET created_at = ? WHERE ticket_id = ?",
            (_stamp(updated), ticket_id),
        )


def seed_database(
    conn: sqlite3.Connection,
    *,
    password: str,
    orders: int = 24,
    tickets: int = 40,
    seed: int = 20260818,
    now: datetime | None = None,
) -> dict[str, int]:
    """Fill an empty database with demo users, orders, tickets and comments."""
    if conn.execute("SELECT EXISTS (SELECT 1 FROM tickets UNION SELECT 1 FROM users)").fetchone()[
        0
    ]:
        raise click.ClickException("The database already contains data; refusing to seed it.")
    rng = random.Random(seed)  # noqa: S311 - demo data, not security
    now = now or datetime.now(UTC)

    admin = create_user(
        conn, email="admin@opsdesk.example", name="Ops Admin", password=password, role="admin"
    )
    agents = [
        create_user(conn, email=email, name=name, password=password, role="agent")
        for name, email in AGENTS
    ]

    order_ids: list[str] = []
    for _ in range(orders):
        picks = rng.sample(PRODUCTS, k=rng.randint(1, 3))
        order = create_order(
            conn,
            OrderCreate(
                customer_name=f"{rng.choice(FIRST_NAMES)} {rng.choice(LAST_NAMES)}",
                customer_email=f"customer{len(order_ids)}@example.com",
                status=rng.choice(ORDER_STATUSES),  # type: ignore[arg-type]
                items=[
                    OrderItemIn(sku=sku, name=name, quantity=rng.randint(1, 3), price=price)
                    for sku, name, price in picks
                ],
            ),
        )
        _backdate_order(conn, order["id"], now - timedelta(days=rng.randint(0, 60)))
        order_ids.append(order["id"])

    for _ in range(tickets):
        actor = rng.choice(agents)
        ticket = create_ticket(
            conn,
            TicketCreate(
                subject=rng.choice(SUBJECTS),
                description="Customer reported an issue and is waiting for a response.",
                priority=rng.choice(PRIORITIES),  # type: ignore[arg-type]
                assignee=rng.choice(AGENTS)[0] if rng.random() > 0.4 else None,
                linked_order_id=rng.choice(order_ids)
                if order_ids and rng.random() > 0.35
                else None,
            ),
            actor.id,
        )
        status = rng.choice(TICKET_STATUSES)
        if status != "open":
            update_ticket(conn, ticket["id"], TicketUpdate(status=status), actor.id)  # type: ignore[arg-type]
        if rng.random() > 0.5:
            add_comment(conn, ticket["id"], rng.choice(COMMENTS), actor.id)
        created = now - timedelta(days=rng.randint(1, 45), minutes=rng.randint(0, 1439))
        updated = min(now, created + timedelta(hours=rng.randint(0, 96)))
        _backdate_ticket(conn, ticket["id"], created, updated)

    return {"users": 1 + len(agents), "orders": orders, "tickets": tickets, "admin_id": admin.id}


@click.command("seed")
@click.option("--orders", default=24, show_default=True, type=click.IntRange(0, 10_000))
@click.option("--tickets", default=40, show_default=True, type=click.IntRange(0, 10_000))
@click.option(
    "--password",
    default=None,
    help="Password for the demo accounts (at least 10 characters). Random if omitted.",
)
@with_appcontext
def seed_command(orders: int, tickets: int, password: str | None) -> None:
    """Create demo accounts, orders and tickets in an empty database."""
    if password is not None and len(password) < 10:
        raise click.BadParameter("must be at least 10 characters", param_hint="--password")
    chosen = password or secrets.token_urlsafe(12)
    conn = get_db()
    init_schema(conn)
    counts = seed_database(conn, password=chosen, orders=orders, tickets=tickets)
    click.echo(f"Seeded {counts['orders']} orders and {counts['tickets']} tickets.")
    click.echo("Demo accounts (all share one password):")
    click.echo("  admin@opsdesk.example  (admin)")
    for _, email in AGENTS:
        click.echo(f"  {email}  (agent)")
    if password is None:
        click.echo(f"Password: {chosen}")
