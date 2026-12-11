from fastapi import FastAPI
from fastapi.testclient import TestClient

from app.core.errors import register_exception_handlers
from app.schemas.crop_listing import CropListingCreate


def test_request_validation_uses_central_error_format() -> None:
    test_app = FastAPI()
    register_exception_handlers(test_app)

    @test_app.post("/listings")
    def create_listing(payload: CropListingCreate) -> dict[str, str]:
        return {"crop_name": payload.crop_name}

    with TestClient(test_app) as client:
        response = client.post(
            "/listings",
            json={
                "category_id": 1,
                "crop_name": "Tomato",
                "quantity": 0,
                "location": "Nashik",
            },
        )

    assert response.status_code == 422
    assert response.json()["error"]["code"] == "validation_error"
    assert response.json()["error"]["details"]
