"""Shared helpers for API tests."""

from __future__ import annotations

from typing import Any

from flask import Flask
from flask.testing import FlaskClient

from opsdesk_api.db import get_db
from opsdesk_api.users import User, create_user

PASSWORD = "correct-horse-battery"


def make_user(app: Flask, email: str = "agent@example.com", role: str = "agent") -> User:
    with app.app_context():
        return create_user(
            get_db(), email=email, name=email.split("@")[0].title(), password=PASSWORD, role=role
        )


def token_for(client: FlaskClient, email: str) -> str:
    response = client.post("/api/auth/login", json={"email": email, "password": PASSWORD})
    assert response.status_code == 200, response.get_json()
    token: str = response.get_json()["token"]
    return token


def auth(token: str) -> dict[str, Any]:
    return {"Authorization": f"Bearer {token}"}
