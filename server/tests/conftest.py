from __future__ import annotations

from collections.abc import Iterator
from pathlib import Path

import pytest
from flask import Flask
from flask.testing import FlaskClient

from opsdesk_api import create_app
from opsdesk_api.config import Settings
from opsdesk_api.db import connect, init_schema


@pytest.fixture
def settings(tmp_path: Path) -> Settings:
    return Settings(
        database_path=str(tmp_path / "test.sqlite3"),
        secret_key="test-secret-key-that-is-long-enough-123",
        testing=True,
    )


@pytest.fixture
def app(settings: Settings) -> Iterator[Flask]:
    conn = connect(settings.database_path)
    init_schema(conn)
    conn.close()
    yield create_app(settings)


@pytest.fixture
def client(app: Flask) -> FlaskClient:
    return app.test_client()


@pytest.fixture
def agent_headers(app: Flask, client: FlaskClient) -> dict[str, str]:
    from tests.helpers import auth, make_user, token_for

    make_user(app, "agent@example.com", "agent")
    return auth(token_for(client, "agent@example.com"))


@pytest.fixture
def admin_headers(app: Flask, client: FlaskClient) -> dict[str, str]:
    from tests.helpers import auth, make_user, token_for

    make_user(app, "admin@example.com", "admin")
    return auth(token_for(client, "admin@example.com"))
