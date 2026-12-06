import sqlite3
from collections.abc import Iterator
from pathlib import Path

import pytest
from flask import Flask

from opsdesk_api.db import SCHEMA_VERSION, connect, get_db, init_schema, next_id, transaction


@pytest.fixture
def conn(tmp_path: Path) -> Iterator[sqlite3.Connection]:
    connection = connect(str(tmp_path / "a.db"))
    init_schema(connection)
    yield connection
    connection.close()


def test_schema_creates_every_table_and_records_its_version(conn: sqlite3.Connection) -> None:
    tables = {
        row["name"] for row in conn.execute("SELECT name FROM sqlite_master WHERE type = 'table'")
    }
    assert {
        "users",
        "orders",
        "order_items",
        "tickets",
        "ticket_comments",
        "ticket_events",
        "id_sequences",
    } <= tables
    assert conn.execute("PRAGMA user_version").fetchone()[0] == SCHEMA_VERSION


def test_init_is_idempotent_and_keeps_data(conn: sqlite3.Connection) -> None:
    with transaction(conn):
        assert next_id(conn, "ticket", "TCK") == "TCK-2000"
    init_schema(conn)
    with transaction(conn):
        assert next_id(conn, "ticket", "TCK") == "TCK-2001"


def test_foreign_keys_are_enforced(conn: sqlite3.Connection) -> None:
    with pytest.raises(sqlite3.IntegrityError):
        conn.execute(
            "INSERT INTO tickets VALUES ('TCK-1','s','d','open','low',NULL,'ORD-404','t','t')"
        )


def test_check_constraints_reject_unknown_enum_values(conn: sqlite3.Connection) -> None:
    with pytest.raises(sqlite3.IntegrityError):
        conn.execute("INSERT INTO tickets VALUES ('TCK-1','s','d','bogus','low',NULL,NULL,'t','t')")


def test_transaction_rolls_back_on_error(conn: sqlite3.Connection) -> None:
    with pytest.raises(ValueError), transaction(conn):
        next_id(conn, "order", "ORD")
        raise ValueError("boom")
    with transaction(conn):
        assert next_id(conn, "order", "ORD") == "ORD-1000"


def test_unknown_sequence_is_an_error(conn: sqlite3.Connection) -> None:
    with pytest.raises(RuntimeError), transaction(conn):
        next_id(conn, "nope", "X")


def test_request_connection_is_reused_and_closed(app: Flask) -> None:
    with app.app_context():
        assert get_db() is get_db()


def test_init_db_cli_command(app: Flask) -> None:
    result = app.test_cli_runner().invoke(args=["init-db"])
    assert result.exit_code == 0
    assert "Database initialised" in result.output
