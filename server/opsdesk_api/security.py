"""Security headers and CORS for every response."""

from __future__ import annotations

from flask import Flask, Response, current_app, request

from .config import Settings

# The API only ever returns JSON or CSV, so nothing may be rendered, framed or
# loaded from its responses.
SECURITY_HEADERS = {
    "X-Content-Type-Options": "nosniff",
    "X-Frame-Options": "DENY",
    "Referrer-Policy": "no-referrer",
    "Content-Security-Policy": "default-src 'none'; frame-ancestors 'none'",
    "Cross-Origin-Resource-Policy": "same-origin",
    "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
}

ALLOWED_METHODS = "GET, POST, PATCH, DELETE, OPTIONS"
ALLOWED_HEADERS = "Authorization, Content-Type"


def _apply_headers(response: Response) -> Response:
    for name, value in SECURITY_HEADERS.items():
        response.headers.setdefault(name, value)
    if request.path.startswith("/api/"):
        # Responses carry personal data; never let shared caches keep them.
        response.headers["Cache-Control"] = "no-store"

    settings: Settings = current_app.config["OPSDESK"]
    origin = request.headers.get("Origin")
    # Exact-match allow-list. Credentials are bearer tokens, not cookies, so
    # Access-Control-Allow-Credentials is never sent.
    if origin and origin in settings.cors_origins:
        response.headers["Access-Control-Allow-Origin"] = origin
        response.headers["Access-Control-Expose-Headers"] = "Location, Content-Disposition"
        if request.method == "OPTIONS":
            response.headers["Access-Control-Allow-Methods"] = ALLOWED_METHODS
            response.headers["Access-Control-Allow-Headers"] = ALLOWED_HEADERS
            response.headers["Access-Control-Max-Age"] = "600"
    response.vary.add("Origin")
    return response


def init_app(app: Flask) -> None:
    @app.before_request
    def answer_preflight() -> Response | None:
        # CORS preflights carry no credentials; answer them before auth runs.
        if request.method == "OPTIONS" and request.headers.get("Access-Control-Request-Method"):
            return Response(status=204)
        return None

    app.after_request(_apply_headers)
