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
