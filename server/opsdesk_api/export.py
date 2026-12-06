"""CSV export of tickets."""

from __future__ import annotations

import csv
import io
import sqlite3
from collections.abc import Iterable

from .tickets import list_tickets
from .validation import TicketQuery

EXPORT_LIMIT = 10_000
COLUMNS = (
    ("id", "ID"),
    ("subject", "Subject"),
    ("status", "Status"),
    ("priority", "Priority"),
    ("assignee", "Assignee"),
    ("linkedOrderId", "Linked order"),
    ("createdAt", "Created"),
    ("updatedAt", "Updated"),
    ("description", "Description"),
)

# A cell starting with one of these is treated as a formula by Excel, Sheets
# and LibreOffice ("CSV injection"), so it is prefixed with a quote.
_FORMULA_PREFIXES = ("=", "+", "-", "@", "\t", "\r")


def safe_cell(value: object) -> str:
    text = "" if value is None else str(value)
    return f"'{text}" if text.startswith(_FORMULA_PREFIXES) else text


def tickets_csv(conn: sqlite3.Connection, query: TicketQuery) -> str:
    """All tickets matching the filters (pagination ignored, capped at EXPORT_LIMIT)."""
    rows: Iterable[dict[str, object]] = list_tickets(
        conn, query.model_copy(update={"page": 1, "page_size": EXPORT_LIMIT})
    ).items
    buffer = io.StringIO()
    writer = csv.writer(buffer, lineterminator="\r\n")
    writer.writerow([title for _, title in COLUMNS])
    for row in rows:
        writer.writerow([safe_cell(row[key]) for key, _ in COLUMNS])
    return buffer.getvalue()
