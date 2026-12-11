from fastapi.testclient import TestClient

from app.api.v1 import health
from app.core.errors import DatabaseUnavailable
from app.main import app


def test_health_reports_database_connection(monkeypatch) -> None:
    monkeypatch.setattr(health, "verify_database_connection", lambda: None)

    with TestClient(app) as client:
        response = client.get("/api/v1/health")

    assert response.status_code == 200
    assert response.json() == {"status": "ok", "database": "connected"}


def test_health_returns_service_unavailable_when_database_is_down(
    monkeypatch,
) -> None:
    def raise_database_unavailable() -> None:
        raise DatabaseUnavailable("connection failed")

    monkeypatch.setattr(health, "verify_database_connection", raise_database_unavailable)

    with TestClient(app) as client:
        response = client.get("/api/v1/health")

    assert response.status_code == 503
    assert response.json()["error"]["code"] == "database_unavailable"
