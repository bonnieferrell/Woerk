"""Consistent JSON error responses.

Every error body has the same shape so clients can handle them generically:

    {"error": {"code": "validation_error", "message": "...", "details": [...]}}
"""

from __future__ import annotations

import logging
from typing import Any

from flask import Flask, jsonify
from flask.typing import ResponseReturnValue
from werkzeug.exceptions import HTTPException

logger = logging.getLogger("opsdesk.errors")


class ApiError(Exception):
    """An error with an HTTP status and a stable machine-readable code."""

    status = 400
    code = "bad_request"

    def __init__(self, message: str, *, details: list[dict[str, Any]] | None = None) -> None:
        super().__init__(message)
        self.message = message
        self.details = details or []


class InvalidRequestError(ApiError):
    status = 400
    code = "validation_error"


class UnauthorizedError(ApiError):
    status = 401
    code = "unauthorized"


class ForbiddenError(ApiError):
    status = 403
    code = "forbidden"


class NotFoundError(ApiError):
    status = 404
    code = "not_found"


class ConflictError(ApiError):
    status = 409
    code = "conflict"


class RateLimitError(ApiError):
    status = 429
    code = "too_many_requests"


def error_body(code: str, message: str, details: list[dict[str, Any]] | None = None) -> Any:
    return jsonify(error={"code": code, "message": message, "details": details or []})


def register_error_handlers(app: Flask) -> None:
    @app.errorhandler(ApiError)
    def handle_api_error(error: ApiError) -> ResponseReturnValue:
        return error_body(error.code, error.message, error.details), error.status

    @app.errorhandler(HTTPException)
    def handle_http_exception(error: HTTPException) -> ResponseReturnValue:
        status = error.code or 500
        code = (error.name or "error").lower().replace(" ", "_")
        return error_body(code, error.description or error.name), status

    @app.errorhandler(Exception)
    def handle_unexpected(error: Exception) -> ResponseReturnValue:
        # Log the details server-side; never leak internals to the client. The
        # request id in the message lets a user's report be matched to this log.
        from .request_log import current_request_id

        request_id = current_request_id()
        logger.exception("Unhandled error (request_id=%s)", request_id, exc_info=error)
        return error_body(
            "internal_error", f"An unexpected error occurred (reference {request_id})."
        ), 500
