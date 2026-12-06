"""OpsDesk API: a Flask application backed by SQLite."""

from __future__ import annotations

from flask import Flask, jsonify
from flask.typing import ResponseReturnValue

from . import db
from .config import Settings
from .errors import register_error_handlers


def create_app(settings: Settings | None = None) -> Flask:
    """Application factory. Tests pass explicit settings; production reads the environment."""
    app = Flask(__name__)
    settings = settings or Settings.from_env()
    app.config["OPSDESK"] = settings
    app.config["TESTING"] = settings.testing
    app.json.sort_keys = False  # type: ignore[attr-defined]

    db.init_app(app)
    register_error_handlers(app)

    @app.get("/api/health")
    def health() -> ResponseReturnValue:
        return jsonify(status="ok"), 200

    return app
