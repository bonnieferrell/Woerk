"""OpsDesk API: a Flask application backed by SQLite."""

from __future__ import annotations

from flask import Flask, jsonify
from flask.typing import ResponseReturnValue

from . import cli, db, request_log, security
from .auth import make_limiter
from .config import Settings
from .errors import register_error_handlers


def create_app(settings: Settings | None = None) -> Flask:
    """Application factory. Tests pass explicit settings; production reads the environment."""
    # A JSON API: no static folder, so Flask does not expose a /static route.
    app = Flask(__name__, static_folder=None)
    settings = settings or Settings.from_env()
    app.config["OPSDESK"] = settings
    app.config["TESTING"] = settings.testing
    app.json.sort_keys = False  # type: ignore[attr-defined]

    db.init_app(app)
    register_error_handlers(app)
    cli.init_app(app)
    security.init_app(app)
    request_log.init_app(app)
    if not settings.testing:
        request_log.configure_logging(settings.log_level)
    app.extensions["opsdesk_login_limiter"] = make_limiter(settings)

    from .routes import auth as auth_routes
    from .routes import orders as order_routes
    from .routes import stats as stats_routes
    from .routes import tickets as ticket_routes

    app.register_blueprint(auth_routes.bp)
    app.register_blueprint(order_routes.bp)
    app.register_blueprint(ticket_routes.bp)
    app.register_blueprint(stats_routes.bp)

    # The schema is idempotent, so creating it at start-up means `flask run`
    # works on a fresh checkout without a separate init step.
    conn = db.connect(settings.database_path)
    try:
        db.init_schema(conn)
    finally:
        conn.close()

    @app.get("/api/health")
    def health() -> ResponseReturnValue:
        return jsonify(status="ok"), 200

    return app
