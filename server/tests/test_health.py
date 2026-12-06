from opsdesk_api import create_app
from opsdesk_api.config import Settings


def test_health_endpoint_reports_ok() -> None:
    app = create_app(Settings(testing=True))
    response = app.test_client().get("/api/health")
    assert response.status_code == 200
    assert response.get_json() == {"status": "ok"}
