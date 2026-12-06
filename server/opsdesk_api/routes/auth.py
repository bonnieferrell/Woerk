"""Sign-in, current user and user management."""

from __future__ import annotations

from flask import Blueprint, jsonify
from flask.typing import ResponseReturnValue

from ..auth import (
    check_login_rate,
    current_user,
    issue_token,
    json_body,
    limiter_for_app,
    login_required,
    role_required,
)
from ..db import get_db
from ..errors import UnauthorizedError
from ..users import authenticate, create_user, list_users
from ..validation import LoginRequest, UserCreate, parse

bp = Blueprint("auth", __name__, url_prefix="/api")


@bp.post("/auth/login")
def login() -> ResponseReturnValue:
    body = parse(LoginRequest, json_body())
    limiter = limiter_for_app()
    check_login_rate(limiter, body.email)
    user = authenticate(get_db(), body.email, body.password)
    if user is None:
        # Same message whether the email or the password was wrong.
        raise UnauthorizedError("Incorrect email or password.")
    return jsonify(token=issue_token(user), user=user.to_json())


@bp.get("/auth/me")
@login_required
def me() -> ResponseReturnValue:
    return jsonify(user=current_user().to_json())


@bp.get("/users")
@login_required
def users_index() -> ResponseReturnValue:
    """Everyone signed in may list users, e.g. to pick an assignee."""
    return jsonify(users=[user.to_json() for user in list_users(get_db())])


@bp.post("/users")
@role_required("admin")
def users_create() -> ResponseReturnValue:
    body = parse(UserCreate, json_body())
    user = create_user(
        get_db(), email=body.email, name=body.name, password=body.password, role=body.role
    )
    return jsonify(user=user.to_json()), 201
