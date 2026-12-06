import pytest
from flask import Flask
from flask.testing import FlaskClient

from opsdesk_api.errors import ConflictError, NotFoundError


def test_unknown_route_returns_json_404(client: FlaskClient) -> None:
    response = client.get("/api/nope")
    assert response.status_code == 404
    assert response.get_json()["error"]["code"] == "not_found"


def test_wrong_method_returns_json_405(client: FlaskClient) -> None:
    response = client.delete("/api/health")
    assert response.status_code == 405
    assert response.get_json()["error"]["code"] == "method_not_allowed"


def test_api_errors_use_their_status_and_code(app: Flask) -> None:
    @app.get("/api/_test/conflict")
    def conflict() -> None:
        raise ConflictError("Already exists", details=[{"field": "email", "message": "taken"}])

    @app.get("/api/_test/missing")
    def missing() -> None:
        raise NotFoundError("Nothing here")

    client = app.test_client()
    body = client.get("/api/_test/conflict").get_json()
    assert body == {
        "error": {
            "code": "conflict",
            "message": "Already exists",
            "details": [{"field": "email", "message": "taken"}],
        }
    }
    assert client.get("/api/_test/missing").status_code == 404


def test_unexpected_errors_do_not_leak_details(
    app: Flask, caplog: pytest.LogCaptureFixture
) -> None:
    @app.get("/api/_test/crash")
    def crash() -> None:
        raise RuntimeError("database password is hunter2")

    app.config["PROPAGATE_EXCEPTIONS"] = False
    response = app.test_client().get("/api/_test/crash")
    assert response.status_code == 500
    assert "hunter2" not in response.get_data(as_text=True)
    assert response.get_json()["error"]["code"] == "internal_error"
    assert "hunter2" in caplog.text
