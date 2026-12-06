import sqlite3
from collections.abc import Iterator
from datetime import UTC, datetime
from pathlib import Path

import click
import pytest
from flask import Flask
from flask.testing import FlaskClient

from opsdesk_api.db import connect, init_schema
from opsdesk_api.seed import seed_database

NOW = datetime(2026, 6, 1, 12, tzinfo=UTC)
PASSWORD = "demo-password-123"


@pytest.fixture
def conn(tmp_path: Path) -> Iterator[sqlite3.Connection]:
    connection = connect(str(tmp_path / "seed.db"))
    init_schema(connection)
    yield connection
    connection.close()


def snapshot(conn: sqlite3.Connection) -> list[tuple[object, ...]]:
    return [
        tuple(row)
        for row in conn.execute(
            "SELECT id, subject, status, priority, assignee, linked_order_id, created_at "
            "FROM tickets ORDER BY id"
        )
    ]


def test_seeds_the_requested_amounts(conn: sqlite3.Connection) -> None:
    counts = seed_database(conn, password=PASSWORD, orders=5, tickets=12, now=NOW)
    assert counts["users"] == 3
    assert conn.execute("SELECT COUNT(*) FROM orders").fetchone()[0] == 5
    assert conn.execute("SELECT COUNT(*) FROM tickets").fetchone()[0] == 12
    assert conn.execute("SELECT COUNT(*) FROM ticket_events").fetchone()[0] >= 12


def test_is_deterministic(tmp_path: Path) -> None:
    snapshots = []
    for name in ("a.db", "b.db"):
        conn = connect(str(tmp_path / name))
        init_schema(conn)
        seed_database(conn, password=PASSWORD, orders=5, tickets=10, now=NOW)
        snapshots.append(snapshot(conn))
        conn.close()
    assert snapshots[0] == snapshots[1]


def test_never_dates_anything_in_the_future(conn: sqlite3.Connection) -> None:
    seed_database(conn, password=PASSWORD, orders=10, tickets=30, now=NOW)
    latest = conn.execute(
        "SELECT MAX(t) FROM (SELECT updated_at AS t FROM tickets UNION ALL "
        "SELECT created_at FROM orders UNION ALL SELECT created_at FROM ticket_events "
        "UNION ALL SELECT created_at FROM ticket_comments)"
    ).fetchone()[0]
    assert latest <= NOW.isoformat().replace("+00:00", "Z")
    inverted = conn.execute("SELECT COUNT(*) FROM tickets WHERE updated_at < created_at")
    assert inverted.fetchone()[0] == 0


def test_refuses_to_seed_a_database_that_has_data(conn: sqlite3.Connection) -> None:
    seed_database(conn, password=PASSWORD, orders=1, tickets=1, now=NOW)
    with pytest.raises(click.ClickException, match="refusing"):
        seed_database(conn, password=PASSWORD, orders=1, tickets=1, now=NOW)


def test_seed_cli_and_demo_login(app: Flask, client: FlaskClient) -> None:
    result = app.test_cli_runner().invoke(
        args=["seed", "--orders", "3", "--tickets", "4", "--password", PASSWORD]
    )
    assert result.exit_code == 0, result.output
    assert "admin@opsdesk.example" in result.output
    assert PASSWORD not in result.output
    login = client.post(
        "/api/auth/login", json={"email": "admin@opsdesk.example", "password": PASSWORD}
    )
    assert login.status_code == 200


def test_seed_cli_generates_a_password_when_none_is_given(app: Flask) -> None:
    result = app.test_cli_runner().invoke(args=["seed", "--orders", "1", "--tickets", "1"])
    assert result.exit_code == 0, result.output
    assert "Password: " in result.output


def test_seed_cli_rejects_a_short_password(app: Flask) -> None:
    result = app.test_cli_runner().invoke(args=["seed", "--password", "short"])
    assert result.exit_code != 0
