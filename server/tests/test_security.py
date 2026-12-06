from dataclasses import replace

from flask.testing import FlaskClient

from opsdesk_api import create_app
from opsdesk_api.config import Settings
from opsdesk_api.security import SECURITY_HEADERS

ALLOWED = "http://localhost:5173"


def test_security_headers_on_success_and_error_responses(client: FlaskClient) -> None:
    for path in ("/api/health", "/api/does-not-exist", "/api/tickets"):
        response = client.get(path)
        for name, value in SECURITY_HEADERS.items():
            assert response.headers[name] == value, (path, name)
        assert response.headers["Cache-Control"] == "no-store"


def test_cors_allows_only_listed_origins(client: FlaskClient) -> None:
    allowed = client.get("/api/health", headers={"Origin": ALLOWED})
    assert allowed.headers["Access-Control-Allow-Origin"] == ALLOWED
    assert "Origin" in allowed.headers["Vary"]
    assert "Access-Control-Allow-Credentials" not in allowed.headers

    other = client.get("/api/health", headers={"Origin": "https://evil.example"})
    assert "Access-Control-Allow-Origin" not in other.headers


def test_preflight_is_answered_without_authentication(client: FlaskClient) -> None:
    response = client.options(
        "/api/tickets",
        headers={
            "Origin": ALLOWED,
            "Access-Control-Request-Method": "POST",
            "Access-Control-Request-Headers": "Authorization, Content-Type",
        },
    )
    assert response.status_code == 204
    assert response.headers["Access-Control-Allow-Origin"] == ALLOWED
    assert "PATCH" in response.headers["Access-Control-Allow-Methods"]
    assert "Authorization" in response.headers["Access-Control-Allow-Headers"]


def test_preflight_from_unknown_origin_gets_no_cors_grant(client: FlaskClient) -> None:
    response = client.options(
        "/api/tickets",
        headers={"Origin": "https://evil.example", "Access-Control-Request-Method": "POST"},
    )
    assert "Access-Control-Allow-Origin" not in response.headers


def test_cors_can_be_disabled(settings: Settings) -> None:
    client = create_app(replace(settings, cors_origins=())).test_client()
    response = client.get("/api/health", headers={"Origin": ALLOWED})
    assert "Access-Control-Allow-Origin" not in response.headers
