from fastapi.testclient import TestClient
import pytest

from app.main import app
from app.services import mandi_service
from app.services.weather_service import _build_advisories


class _FakeResponse:
    def __init__(self, data: dict) -> None:
        self._data = data

    def raise_for_status(self) -> None:
        return None

    def json(self) -> dict:
        return self._data


class _FakeAsyncClient:
    def __init__(self, *args, **kwargs) -> None:
        pass

    async def __aenter__(self):
        return self

    async def __aexit__(self, exc_type, exc, tb) -> None:
        return None

    async def get(self, url: str, params: dict | None = None):
        return _FakeResponse(
            {
                "success": True,
                "data": [
                    {
                        "state": "Maharashtra",
                        "district": "Nashik",
                        "market": "Lasalgaon(Niphad)",
                        "commodity": "Onion",
                        "variety": "Red",
                        "arrival_date": "2026-12-11",
                        "min_price": 1200,
                        "max_price": 2500,
                        "modal_price": 2100,
                    }
                ],
            }
        )


def test_keyless_mandi_api_sync_parses_live_records(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(mandi_service.httpx, "AsyncClient", _FakeAsyncClient)
    with TestClient(app) as client:
        login = client.post("/api/v1/auth/demo-login", json={"role": "farmer"})
        headers = {"Authorization": f"Bearer {login.json()['tokens']['accessToken']}"}
        res = client.post("/api/v1/mandi/sync", headers=headers, params={"commodity": "Onion"})
    assert res.status_code == 200
    body = res.json()
    assert body["status"] == "synced"
    assert body["syncedCount"] >= 1
    assert "Mandi-API" in body["source"]


def test_pincode_validation_rejects_non_six_digits() -> None:
    with TestClient(app) as client:
        bad = client.get("/api/v1/geo/pincode/123")
        bad_alpha = client.get("/api/v1/geo/pincode/41100A")
    assert bad.status_code == 422
    assert bad_alpha.status_code == 422


def test_nasa_power_agro_advisories_soil_wetness_and_solar_drying() -> None:
    wet_alerts = _build_advisories(
        temp_max=30.0,
        rain_sum=5.0,
        crop="Onion",
        soil_moisture=0.82,
        solar_mj=12.0,
    )
    assert any(a["type"] == "soil_moisture" and "NASA POWER" in a["titleEn"] for a in wet_alerts)

    dry_alerts = _build_advisories(
        temp_max=32.0,
        rain_sum=0.0,
        crop="Wheat",
        soil_moisture=0.35,
        solar_mj=18.5,
    )
    assert any(a["type"] == "solar_drying" for a in dry_alerts)
