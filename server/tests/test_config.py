import pytest

from opsdesk_api.config import Settings


def test_defaults_are_usable_for_development() -> None:
    settings = Settings.from_env({})
    assert len(settings.secret_key) >= 32
    assert settings.cors_origins == ("http://localhost:5173",)
    assert settings.token_ttl_minutes == 480


def test_reads_environment_variables() -> None:
    settings = Settings.from_env(
        {
            "OPSDESK_DATABASE_PATH": "data/opsdesk.db",
            "OPSDESK_SECRET_KEY": "k" * 40,
            "OPSDESK_TOKEN_TTL_MINUTES": "15",
            "OPSDESK_CORS_ORIGINS": "https://a.example, https://b.example",
            "OPSDESK_LOGIN_ATTEMPTS_PER_MINUTE": "3",
        }
    )
    assert settings.database_path == "data/opsdesk.db"
    assert settings.secret_key == "k" * 40
    assert settings.token_ttl_minutes == 15
    assert settings.cors_origins == ("https://a.example", "https://b.example")
    assert settings.login_attempts_per_minute == 3


def test_empty_cors_list_disables_cors() -> None:
    assert Settings.from_env({"OPSDESK_CORS_ORIGINS": ""}).cors_origins == ()


def test_rejects_short_secret_key() -> None:
    with pytest.raises(RuntimeError, match="at least 32"):
        Settings.from_env({"OPSDESK_SECRET_KEY": "short"})


def test_production_mode_requires_explicit_secret() -> None:
    with pytest.raises(RuntimeError, match="must be set"):
        Settings.from_env({"OPSDESK_REQUIRE_SECRET_KEY": "true"})


def test_rejects_non_positive_token_lifetime() -> None:
    with pytest.raises(RuntimeError, match="positive"):
        Settings.from_env({"OPSDESK_TOKEN_TTL_MINUTES": "0"})


def test_log_level_is_configurable_and_validated() -> None:
    assert Settings.from_env({}).log_level == "INFO"
    assert Settings.from_env({"OPSDESK_LOG_LEVEL": " debug "}).log_level == "DEBUG"
    with pytest.raises(RuntimeError, match="OPSDESK_LOG_LEVEL"):
        Settings.from_env({"OPSDESK_LOG_LEVEL": "chatty"})
