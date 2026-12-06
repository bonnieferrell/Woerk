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
from ..errors import InvalidRequestError, UnauthorizedError
from ..users import (
    authenticate,
    change_password,
    create_user,
    delete_user,
    get_user,
    list_users,
    update_user,
)
from ..validation import LoginRequest, PasswordChange, UserCreate, UserUpdate, parse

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


@bp.post("/auth/password")
@login_required
def password() -> ResponseReturnValue:
    """Change the signed-in user's password. Other sessions are signed out; this one
    receives a fresh token so it can carry on."""
    body = parse(PasswordChange, json_body())
    user = current_user()
    check_login_rate(limiter_for_app(), user.email)  # no brute-forcing the current password
    if not change_password(get_db(), user.id, body.current_password, body.new_password):
        raise InvalidRequestError(
            "Your current password is not correct.",
            details=[{"field": "currentPassword", "message": "incorrect"}],
        )
    refreshed = get_user(get_db(), user.id) or user
    return jsonify(token=issue_token(refreshed), user=refreshed.to_json())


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


@bp.patch("/users/<int:user_id>")
@role_required("admin")
def users_update(user_id: int) -> ResponseReturnValue:
    body = parse(UserUpdate, json_body())
    user = update_user(get_db(), user_id, name=body.name, role=body.role)
    return jsonify(user=user.to_json())


@bp.delete("/users/<int:user_id>")
@role_required("admin")
def users_delete(user_id: int) -> ResponseReturnValue:
    delete_user(get_db(), user_id, acting_user_id=current_user().id)
    return "", 204
