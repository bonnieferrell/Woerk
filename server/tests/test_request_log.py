import logging
import re

import pytest
from flask import Flask
from flask.testing import FlaskClient


def test_every_response_has_a_request_id(client: FlaskClient) -> None:
    first = client.get("/api/health").headers["X-Request-ID"]
    second = client.get("/api/nope").headers["X-Request-ID"]
    assert re.fullmatch(r"[0-9a-f]{32}", first)
    assert first != second


def test_a_safe_incoming_id_is_kept_and_an_unsafe_one_replaced(client: FlaskClient) -> None:
    kept = client.get("/api/health", headers={"X-Request-ID": "trace-123.abc"})
    assert kept.headers["X-Request-ID"] == "trace-123.abc"
    for hostile in ("<script>alert(1)</script>", "x" * 65, "a b=c user=1"):
        replaced = client.get("/api/health", headers={"X-Request-ID": hostile})
        assert re.fullmatch(r"[0-9a-f]{32}", replaced.headers["X-Request-ID"]), hostile


def test_logs_one_line_per_request_with_user_and_status(
    client: FlaskClient, agent_headers: dict[str, str], caplog: pytest.LogCaptureFixture
) -> None:
    with caplog.at_level(logging.INFO, logger="opsdesk.access"):
        response = client.get("/api/tickets", headers=agent_headers)
    lines = [r.getMessage() for r in caplog.records if r.name == "opsdesk.access"]
    assert len(lines) == 1
    request_id = response.headers["X-Request-ID"]
    assert re.fullmatch(
        rf"GET /api/tickets 200 \d+\.\dms request_id={request_id} user=\d+", lines[0]
    )


def test_logs_anonymous_requests_without_a_user(
    client: FlaskClient, caplog: pytest.LogCaptureFixture
) -> None:
    with caplog.at_level(logging.INFO, logger="opsdesk.access"):
        client.get("/api/tickets")
    line = next(r.getMessage() for r in caplog.records if r.name == "opsdesk.access")
    assert line.startswith("GET /api/tickets 401 ") and line.endswith("user=-")


def test_internal_errors_quote_the_request_id(app: Flask) -> None:
    @app.get("/api/_test/boom")
    def boom() -> None:
        raise RuntimeError("boom")

    app.config["PROPAGATE_EXCEPTIONS"] = False
    response = app.test_client().get("/api/_test/boom")
    request_id = response.headers["X-Request-ID"]
    assert f"(reference {request_id})" in response.get_json()["error"]["message"]


def test_configure_logging_adds_one_handler_and_respects_existing_setup() -> None:
    from opsdesk_api.request_log import configure_logging

    logger = logging.getLogger("opsdesk")
    saved = (logger.level, list(logger.handlers))
    try:
        logger.handlers.clear()
        configure_logging("WARNING")
        configure_logging("WARNING")
        assert len(logger.handlers) == 1
        assert logger.level == logging.WARNING
    finally:
        logger.setLevel(saved[0])
        logger.handlers[:] = saved[1]
