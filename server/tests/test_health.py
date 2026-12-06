from pathlib import Path

from opsdesk_api import create_app
from opsdesk_api.config import Settings


def test_health_endpoint_reports_ok() -> None:
    app = create_app(Settings(testing=True))
    response = app.test_client().get("/api/health")
    assert response.status_code == 200
    assert response.get_json() == {"status": "ok"}


def test_app_creates_its_schema_on_startup(tmp_path: Path) -> None:
    database = tmp_path / "fresh" / "opsdesk.sqlite3"
    app = create_app(Settings(database_path=str(database), secret_key="s" * 40, testing=True))
    assert database.exists()
    # The very first request on a brand-new database already works.
    response = app.test_client().post(
        "/api/auth/login", json={"email": "nobody@example.com", "password": "x"}
    )
    assert response.status_code == 401
