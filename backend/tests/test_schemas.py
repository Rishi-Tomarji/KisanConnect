import pytest
from pydantic import ValidationError

from app.core.config import Settings
from app.schemas.crop_listing import CropListingCreate
from app.schemas.user import UserCreate


def test_user_schema_rejects_invalid_email() -> None:
    with pytest.raises(ValidationError):
        UserCreate.model_validate({"email": "not-an-email"})


def test_listing_schema_rejects_non_positive_quantity() -> None:
    with pytest.raises(ValidationError):
        CropListingCreate.model_validate(
            {
                "category_id": 1,
                "crop_name": "Tomato",
                "quantity": 0,
                "location": "Nashik",
            }
        )


def test_listing_schema_accepts_valid_payload() -> None:
    listing = CropListingCreate.model_validate(
        {
            "category_id": 1,
            "crop_name": "Tomato",
            "quantity": "10.500",
            "unit": "quintal",
            "asking_price": "1850.00",
            "location": "Nashik",
        }
    )

    assert listing.quantity == 10.500
    assert listing.unit == "quintal"


def test_listing_schema_rejects_unexpected_fields() -> None:
    with pytest.raises(ValidationError):
        CropListingCreate.model_validate(
            {
                "category_id": 1,
                "crop_name": "Tomato",
                "quantity": "10",
                "location": "Nashik",
                "unrecognized": "value",
            }
        )


def test_database_configuration_rejects_non_postgresql_urls() -> None:
    with pytest.raises(ValidationError):
        Settings(database_url="sqlite:///local.db")
