"""SQLite access: one connection per request, schema creation and small helpers."""

from __future__ import annotations

import sqlite3
from collections.abc import Iterator
from contextlib import contextmanager
from datetime import UTC, datetime
from importlib import resources
from pathlib import Path

import click
from flask import Flask, current_app, g
from flask.cli import with_appcontext

from .config import Settings

SCHEMA_VERSION = 1


def utc_now() -> str:
    """Current time as an ISO-8601 UTC string with millisecond precision ("...Z")."""
    return datetime.now(UTC).isoformat(timespec="milliseconds").replace("+00:00", "Z")


def connect(database_path: str) -> sqlite3.Connection:
    if database_path != ":memory:":
        Path(database_path).parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(database_path, detect_types=0, isolation_level=None)
    conn.row_factory = sqlite3.Row
    # Foreign keys are off by default in SQLite; the schema relies on them.
    conn.execute("PRAGMA foreign_keys = ON")
    conn.execute("PRAGMA busy_timeout = 5000")
    if database_path != ":memory:":
        conn.execute("PRAGMA journal_mode = WAL")
    return conn


def get_db() -> sqlite3.Connection:
    """The current request's connection, opened on first use."""
    if "db" not in g:
        settings: Settings = current_app.config["OPSDESK"]
        g.db = connect(settings.database_path)
    conn: sqlite3.Connection = g.db
    return conn


def close_db(_error: BaseException | None = None) -> None:
    conn = g.pop("db", None)
    if conn is not None:
        conn.close()


@contextmanager
def transaction(conn: sqlite3.Connection) -> Iterator[sqlite3.Connection]:
    """Run a block atomically: commit on success, roll back on any exception."""
    conn.execute("BEGIN IMMEDIATE")
    try:
        yield conn
    except BaseException:
        conn.execute("ROLLBACK")
        raise
    else:
        conn.execute("COMMIT")


def init_schema(conn: sqlite3.Connection) -> None:
    """Create all tables if they do not exist. Safe to run repeatedly."""
    schema = resources.files(__package__).joinpath("schema.sql").read_text(encoding="utf-8")
    conn.executescript(schema)
    conn.execute(f"PRAGMA user_version = {SCHEMA_VERSION}")


def next_id(conn: sqlite3.Connection, sequence: str, prefix: str) -> str:
    """Allocate the next id of a sequence (e.g. TCK-2000). Call inside a transaction."""
    row = conn.execute(
        "UPDATE id_sequences SET next_value = next_value + 1 WHERE name = ? "
        "RETURNING next_value - 1 AS value",
        (sequence,),
    ).fetchone()
    if row is None:
        raise RuntimeError(f"Unknown id sequence {sequence!r}")
    return f"{prefix}-{row['value']}"


@click.command("init-db")
@with_appcontext
def init_db_command() -> None:
    """Create the database tables (existing data is kept)."""
    init_schema(get_db())
    click.echo("Database initialised.")


def init_app(app: Flask) -> None:
    app.teardown_appcontext(close_db)
    app.cli.add_command(init_db_command)
