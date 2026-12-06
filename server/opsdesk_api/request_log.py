"""Request IDs and one access-log line per request."""

from __future__ import annotations

import logging
import re
import time
import uuid

from flask import Flask, Response, g, request

logger = logging.getLogger("opsdesk.access")

# Accept an id from a trusted proxy (for end-to-end tracing) only if it is
# short and harmless; anything else could be used to forge log lines.
_SAFE_ID = re.compile(r"^[A-Za-z0-9._-]{1,64}$")


def current_request_id() -> str:
    request_id: str = g.get("request_id", "-")
    return request_id


def configure_logging(level: str) -> None:
    """Send OpsDesk's logs (access lines and errors) to stderr at the given level.

    Only done when nothing else has configured the "opsdesk" logger, so a host
    application or test runner keeps control of its own logging.
    """
    root = logging.getLogger("opsdesk")
    root.setLevel(level)
    if not root.handlers:
        handler = logging.StreamHandler()
        handler.setFormatter(logging.Formatter("%(asctime)s %(levelname)s %(name)s %(message)s"))
        root.addHandler(handler)


def init_app(app: Flask) -> None:
    @app.before_request
    def start_timer() -> None:
        incoming = request.headers.get("X-Request-ID", "")
        g.request_id = incoming if _SAFE_ID.match(incoming) else uuid.uuid4().hex
        g.request_started = time.perf_counter()

    @app.after_request
    def log_request(response: Response) -> Response:
        response.headers["X-Request-ID"] = current_request_id()
        duration_ms = (time.perf_counter() - g.get("request_started", time.perf_counter())) * 1000
        user = g.get("current_user")
        logger.info(
            "%s %s %s %.1fms request_id=%s user=%s",
            request.method,
            request.path,
            response.status_code,
            duration_ms,
            current_request_id(),
            user.id if user is not None else "-",
        )
        return response
