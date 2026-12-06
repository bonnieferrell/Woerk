import time

from flask import Flask
from flask.testing import FlaskClient
from werkzeug.test import TestResponse

from tests.helpers import PASSWORD, auth, make_user, token_for

NEW_PASSWORD = "a-brand-new-password"


def change(client: FlaskClient, token: str, current: str, new: str) -> TestResponse:
    return client.post(
        "/api/auth/password",
        json={"currentPassword": current, "newPassword": new},
        headers=auth(token),
    )


def test_requires_authentication(client: FlaskClient) -> None:
    response = client.post(
        "/api/auth/password", json={"currentPassword": "x", "newPassword": NEW_PASSWORD}
    )
    assert response.status_code == 401


def test_changes_the_password_and_returns_a_working_token(app: Flask, client: FlaskClient) -> None:
    make_user(app, "ana@example.com")
    token = token_for(client, "ana@example.com")
    response = change(client, token, PASSWORD, NEW_PASSWORD)
    assert response.status_code == 200
    fresh = response.get_json()["token"]
    assert client.get("/api/auth/me", headers=auth(fresh)).status_code == 200

    old_login = client.post(
        "/api/auth/login", json={"email": "ana@example.com", "password": PASSWORD}
    )
    assert old_login.status_code == 401
    new_login = client.post(
        "/api/auth/login", json={"email": "ana@example.com", "password": NEW_PASSWORD}
    )
    assert new_login.status_code == 200


def test_signs_out_sessions_issued_before_the_change(app: Flask, client: FlaskClient) -> None:
    make_user(app, "ana@example.com")
    other_session = token_for(client, "ana@example.com")
    time.sleep(1.1)  # JWT iat has one-second precision
    this_session = token_for(client, "ana@example.com")
    response = change(client, this_session, PASSWORD, NEW_PASSWORD)
    assert response.status_code == 200

    expired = client.get("/api/auth/me", headers=auth(other_session))
    assert expired.status_code == 401
    assert "expired" in expired.get_json()["error"]["message"]


def test_rejects_a_wrong_current_password(app: Flask, client: FlaskClient) -> None:
    make_user(app, "ana@example.com")
    token = token_for(client, "ana@example.com")
    response = change(client, token, "not-my-password", NEW_PASSWORD)
    assert response.status_code == 400
    assert response.get_json()["error"]["details"][0]["field"] == "currentPassword"


def test_validates_the_new_password(app: Flask, client: FlaskClient) -> None:
    make_user(app, "ana@example.com")
    token = token_for(client, "ana@example.com")
    assert change(client, token, PASSWORD, "short").status_code == 400
    same = change(client, token, PASSWORD, PASSWORD)
    assert same.status_code == 400
    assert "different" in same.get_json()["error"]["message"]


def test_wrong_current_passwords_are_rate_limited(app: Flask, client: FlaskClient) -> None:
    make_user(app, "ana@example.com")
    token = token_for(client, "ana@example.com")  # one attempt used by the login
    codes = [change(client, token, "guess", NEW_PASSWORD).status_code for _ in range(10)]
    assert codes[-1] == 429
