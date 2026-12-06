from datetime import UTC, datetime, timedelta

import jwt
from flask import Flask
from flask.testing import FlaskClient

from opsdesk_api.auth import SlidingWindowLimiter, issue_token
from opsdesk_api.config import Settings
from tests.helpers import PASSWORD, auth, make_user, token_for


class TestLogin:
    def test_returns_a_token_and_the_user(self, app: Flask, client: FlaskClient) -> None:
        make_user(app, "ana@example.com")
        response = client.post(
            "/api/auth/login", json={"email": "ANA@example.com ", "password": PASSWORD}
        )
        assert response.status_code == 200
        body = response.get_json()
        assert body["user"]["email"] == "ana@example.com"
        assert "passwordHash" not in body["user"] and "password_hash" not in body["user"]
        assert isinstance(body["token"], str)

    def test_same_error_for_wrong_password_and_unknown_email(
        self, app: Flask, client: FlaskClient
    ) -> None:
        make_user(app, "ana@example.com")
        wrong = client.post("/api/auth/login", json={"email": "ana@example.com", "password": "x"})
        unknown = client.post(
            "/api/auth/login", json={"email": "nobody@example.com", "password": PASSWORD}
        )
        assert wrong.status_code == unknown.status_code == 401
        assert wrong.get_json() == unknown.get_json()

    def test_rejects_malformed_bodies(self, client: FlaskClient) -> None:
        assert client.post("/api/auth/login", data="nope").status_code == 400
        assert client.post("/api/auth/login", json={"email": "a"}).status_code == 400

    def test_is_rate_limited_per_address_and_email(self, settings: Settings) -> None:
        from dataclasses import replace

        from opsdesk_api import create_app
        from opsdesk_api.db import connect, init_schema

        limited = replace(settings, login_attempts_per_minute=3)
        conn = connect(limited.database_path)
        init_schema(conn)
        conn.close()
        client = create_app(limited).test_client()
        bad = {"email": "x@example.com", "password": "wrong"}
        codes = [client.post("/api/auth/login", json=bad).status_code for _ in range(4)]
        assert codes == [401, 401, 401, 429]
        body = client.post("/api/auth/login", json=bad).get_json()
        assert body["error"]["code"] == "too_many_requests"
        assert body["error"]["details"][0]["retryAfterSeconds"] >= 1
        # A different account from the same address is not blocked.
        other = {"email": "y@example.com", "password": "wrong"}
        assert client.post("/api/auth/login", json=other).status_code == 401


class TestTokens:
    def test_me_requires_a_token(self, client: FlaskClient) -> None:
        response = client.get("/api/auth/me")
        assert response.status_code == 401
        assert response.get_json()["error"]["code"] == "unauthorized"

    def test_me_returns_the_signed_in_user(self, app: Flask, client: FlaskClient) -> None:
        make_user(app, "ana@example.com")
        token = token_for(client, "ana@example.com")
        assert client.get("/api/auth/me", headers=auth(token)).get_json()["user"]["name"] == "Ana"

    def test_rejects_expired_tokens(self, app: Flask, client: FlaskClient) -> None:
        user = make_user(app)
        with app.app_context():
            token = issue_token(user, now=datetime.now(UTC) - timedelta(days=2))
        response = client.get("/api/auth/me", headers=auth(token))
        assert response.status_code == 401
        assert "expired" in response.get_json()["error"]["message"]

    def test_rejects_tokens_signed_with_another_key(self, app: Flask, client: FlaskClient) -> None:
        user = make_user(app)
        forged = jwt.encode(
            {
                "sub": str(user.id),
                "iat": datetime.now(UTC),
                "exp": datetime.now(UTC) + timedelta(hours=1),
            },
            "some-other-secret-key-of-sufficient-length",
            algorithm="HS256",
        )
        assert client.get("/api/auth/me", headers=auth(forged)).status_code == 401

    def test_rejects_unsigned_tokens(self, app: Flask, client: FlaskClient) -> None:
        user = make_user(app)
        unsigned = jwt.encode(
            {
                "sub": str(user.id),
                "iat": datetime.now(UTC),
                "exp": datetime.now(UTC) + timedelta(hours=1),
            },
            key=None,
            algorithm="none",
        )
        assert client.get("/api/auth/me", headers=auth(unsigned)).status_code == 401

    def test_rejects_wrong_scheme_and_garbage(self, client: FlaskClient) -> None:
        assert client.get("/api/auth/me", headers={"Authorization": "Basic abc"}).status_code == 401
        assert client.get("/api/auth/me", headers=auth("not.a.jwt")).status_code == 401

    def test_deleted_users_lose_access_immediately(self, app: Flask, client: FlaskClient) -> None:
        make_user(app, "gone@example.com")
        token = token_for(client, "gone@example.com")
        with app.app_context():
            from opsdesk_api.db import get_db

            get_db().execute("DELETE FROM users WHERE email = 'gone@example.com'")
        assert client.get("/api/auth/me", headers=auth(token)).status_code == 401


class TestUsers:
    def test_any_signed_in_user_can_list_users(
        self, client: FlaskClient, agent_headers: dict[str, str]
    ) -> None:
        users = client.get("/api/users", headers=agent_headers).get_json()["users"]
        assert [u["email"] for u in users] == ["agent@example.com"]

    def test_only_admins_can_create_users(
        self, client: FlaskClient, agent_headers: dict[str, str], admin_headers: dict[str, str]
    ) -> None:
        new = {"email": "new@example.com", "name": "New", "password": "long-enough-pw"}
        forbidden = client.post("/api/users", json=new, headers=agent_headers)
        assert forbidden.status_code == 403
        created = client.post("/api/users", json=new, headers=admin_headers)
        assert created.status_code == 201
        assert created.get_json()["user"]["role"] == "agent"

    def test_duplicate_email_is_a_conflict(
        self, client: FlaskClient, admin_headers: dict[str, str]
    ) -> None:
        new = {"email": "Admin@Example.com", "name": "Dup", "password": "long-enough-pw"}
        response = client.post("/api/users", json=new, headers=admin_headers)
        assert response.status_code == 409


class TestLimiter:
    def test_allows_up_to_the_limit_within_the_window(self) -> None:
        now = [0.0]
        limiter = SlidingWindowLimiter(2, window=60, clock=lambda: now[0])
        assert limiter.hit("k") is None
        assert limiter.hit("k") is None
        retry = limiter.hit("k")
        assert retry is not None and 0 < retry <= 60
        now[0] = 60.0
        assert limiter.hit("k") is None

    def test_reset_clears_a_key(self) -> None:
        limiter = SlidingWindowLimiter(1)
        limiter.hit("k")
        limiter.reset("k")
        assert limiter.hit("k") is None


def test_create_user_cli(app: Flask) -> None:
    runner = app.test_cli_runner()
    result = runner.invoke(
        args=[
            "create-user",
            "--email",
            "cli@example.com",
            "--name",
            "Cli",
            "--role",
            "admin",
            "--password",
            "long-enough-pw",
        ]
    )
    assert result.exit_code == 0, result.output
    assert "Created admin cli@example.com" in result.output
    weak = runner.invoke(
        args=["create-user", "--email", "w@example.com", "--name", "W", "--password", "short"]
    )
    assert weak.exit_code != 0
    assert "password" in weak.output
