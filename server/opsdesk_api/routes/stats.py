"""Dashboard statistics."""

from __future__ import annotations

from flask import Blueprint, jsonify
from flask.typing import ResponseReturnValue

from ..auth import login_required
from ..db import get_db
from ..stats import dashboard_stats

bp = Blueprint("stats", __name__, url_prefix="/api")


@bp.get("/stats")
@login_required
def stats() -> ResponseReturnValue:
    return jsonify(dashboard_stats(get_db()))
