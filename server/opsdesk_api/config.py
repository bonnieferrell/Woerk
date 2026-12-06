"""Configuration, read from environment variables with safe defaults for development."""

from __future__ import annotations

import os
import secrets
from dataclasses import dataclass, field
from pathlib import Path

DEFAULT_DATABASE = Path(__file__).resolve().parent.parent / "instance" / "opsdesk.sqlite3"


def _bool(value: str | None, default: bool) -> bool:
    if value is None:
        return default
    return value.strip().lower() in {"1", "true", "yes", "on"}


@dataclass(frozen=True)
class Settings:
    """Everything the API can be configured with. See server/README.md."""

    database_path: str = str(DEFAULT_DATABASE)
    # A random key per process is safe for development: tokens simply stop
    # working on restart. Production must set OPSDESK_SECRET_KEY.
    secret_key: str = field(default_factory=lambda: secrets.token_urlsafe(32))
    token_ttl_minutes: int = 60 * 8
    cors_origins: tuple[str, ...] = ("http://localhost:5173",)
    login_attempts_per_minute: int = 10
    testing: bool = False
    require_secret_key: bool = False
    log_level: str = "INFO"

    @classmethod
    def from_env(cls, env: dict[str, str] | None = None) -> Settings:
        env = dict(os.environ) if env is None else env
        defaults = cls()
        origins = env.get("OPSDESK_CORS_ORIGINS")
        settings = cls(
            database_path=env.get("OPSDESK_DATABASE_PATH", defaults.database_path),
            secret_key=env.get("OPSDESK_SECRET_KEY", defaults.secret_key),
            token_ttl_minutes=int(env.get("OPSDESK_TOKEN_TTL_MINUTES", defaults.token_ttl_minutes)),
            cors_origins=(
                tuple(o.strip() for o in origins.split(",") if o.strip())
                if origins is not None
                else defaults.cors_origins
            ),
            login_attempts_per_minute=int(
                env.get("OPSDESK_LOGIN_ATTEMPTS_PER_MINUTE", defaults.login_attempts_per_minute)
            ),
            require_secret_key=_bool(env.get("OPSDESK_REQUIRE_SECRET_KEY"), False),
            log_level=env.get("OPSDESK_LOG_LEVEL", defaults.log_level).strip().upper(),
        )
        if settings.require_secret_key and "OPSDESK_SECRET_KEY" not in env:
            raise RuntimeError(
                "OPSDESK_SECRET_KEY must be set when OPSDESK_REQUIRE_SECRET_KEY is enabled."
            )
        if len(settings.secret_key) < 32:
            raise RuntimeError("OPSDESK_SECRET_KEY must be at least 32 characters long.")
        if settings.log_level not in {"DEBUG", "INFO", "WARNING", "ERROR", "CRITICAL"}:
            raise RuntimeError("OPSDESK_LOG_LEVEL must be DEBUG, INFO, WARNING, ERROR or CRITICAL.")
        if settings.token_ttl_minutes <= 0:
            raise RuntimeError("OPSDESK_TOKEN_TTL_MINUTES must be positive.")
        return settings
