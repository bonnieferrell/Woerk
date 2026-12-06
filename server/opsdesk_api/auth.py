"""Bearer-token authentication, role checks and login rate limiting."""

from __future__ import annotations

import threading
import time
from collections import defaultdict, deque
from collections.abc import Callable
from datetime import UTC, datetime, timedelta
from functools import wraps
from typing import Any, ParamSpec, TypeVar

import jwt
from flask import current_app, g, request

from .config import Settings
from .db import get_db
from .errors import ForbiddenError, RateLimitError, UnauthorizedError
from .users import User, get_user

ALGORITHM = "HS256"
P = ParamSpec("P")
R = TypeVar("R")


def _settings() -> Settings:
    settings: Settings = current_app.config["OPSDESK"]
    return settings


def issue_token(user: User, *, now: datetime | None = None) -> str:
    now = now or datetime.now(UTC)
    payload = {
        "sub": str(user.id),
        "role": user.role,
        "iat": now,
        "exp": now + timedelta(minutes=_settings().token_ttl_minutes),
    }
    return jwt.encode(payload, _settings().secret_key, algorithm=ALGORITHM)


def _user_from_request() -> User:
    header = request.headers.get("Authorization", "")
    scheme, _, token = header.partition(" ")
    if scheme.lower() != "bearer" or not token:
        raise UnauthorizedError("Sign in to continue.")
    try:
        # algorithms is pinned, so a token claiming "none" or another algorithm is refused.
        payload = jwt.decode(
            token,
            _settings().secret_key,
            algorithms=[ALGORITHM],
            options={"require": ["sub", "exp", "iat"]},
        )
    except jwt.ExpiredSignatureError:
        raise UnauthorizedError("Your session has expired. Sign in again.") from None
    except jwt.InvalidTokenError:
        raise UnauthorizedError("Invalid authentication token.") from None
    try:
        user_id = int(payload["sub"])
    except (TypeError, ValueError):
        raise UnauthorizedError("Invalid authentication token.") from None
    # Look the user up every time so deleted users lose access immediately
    # and a role change takes effect without waiting for the token to expire.
    user = get_user(get_db(), user_id)
    if user is None:
        raise UnauthorizedError("Invalid authentication token.")
    if user.password_changed_at is not None and _issued_before(payload, user.password_changed_at):
        # Changing a password signs out every session that used the old one.
        raise UnauthorizedError("Your session has expired. Sign in again.")
    return user


def _issued_before(payload: dict[str, Any], changed_at: str) -> bool:
    """True if the token predates the password change (compared in whole seconds,
    as JWT iat has second precision, so a token issued in the same second survives)."""
    changed = datetime.fromisoformat(changed_at.replace("Z", "+00:00"))
    return int(payload["iat"]) < int(changed.timestamp())


def current_user() -> User:
    user: User = g.current_user
    return user


def login_required(view: Callable[P, R]) -> Callable[P, R]:
    @wraps(view)
    def wrapper(*args: P.args, **kwargs: P.kwargs) -> R:
        g.current_user = _user_from_request()
        return view(*args, **kwargs)

    return wrapper


def role_required(role: str) -> Callable[[Callable[P, R]], Callable[P, R]]:
    def decorator(view: Callable[P, R]) -> Callable[P, R]:
        @wraps(view)
        def wrapper(*args: P.args, **kwargs: P.kwargs) -> R:
            user = _user_from_request()
            if user.role != role:
                raise ForbiddenError("You do not have permission to do that.")
            g.current_user = user
            return view(*args, **kwargs)

        return wrapper

    return decorator


class SlidingWindowLimiter:
    """In-process limiter: at most `limit` events per key in any `window` seconds.

    Good enough for a single server process. Behind several workers, use a
    shared store (e.g. Redis) or the reverse proxy's rate limiting instead.
    """

    def __init__(
        self, limit: int, window: float = 60.0, clock: Callable[[], float] = time.monotonic
    ):
        self.limit = limit
        self.window = window
        self.clock = clock
        self._events: dict[str, deque[float]] = defaultdict(deque)
        self._lock = threading.Lock()

    def hit(self, key: str) -> float | None:
        """Record an attempt. Returns None if allowed, else seconds until the next is allowed."""
        now = self.clock()
        with self._lock:
            events = self._events[key]
            while events and now - events[0] >= self.window:
                events.popleft()
            if len(events) >= self.limit:
                return self.window - (now - events[0])
            events.append(now)
            return None

    def reset(self, key: str) -> None:
        with self._lock:
            self._events.pop(key, None)


def check_login_rate(limiter: SlidingWindowLimiter, email: str) -> None:
    key = f"{request.remote_addr}|{email.strip().lower()}"
    retry_after = limiter.hit(key)
    if retry_after is not None:
        error = RateLimitError("Too many sign-in attempts. Try again in a minute.")
        error.details = [{"retryAfterSeconds": int(retry_after) + 1}]
        raise error


def limiter_for_app() -> SlidingWindowLimiter:
    limiter: SlidingWindowLimiter = current_app.extensions["opsdesk_login_limiter"]
    return limiter


def make_limiter(settings: Settings) -> SlidingWindowLimiter:
    return SlidingWindowLimiter(settings.login_attempts_per_minute)


def json_body() -> Any:
    return request.get_json(silent=True)
