from datetime import datetime
from decimal import Decimal
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field


class CropListingCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    category_id: int = Field(gt=0)
    crop_name: str = Field(min_length=1, max_length=120)
    description: str | None = None
    quantity: Decimal = Field(gt=0, max_digits=12, decimal_places=3)
    unit: Literal["kg", "quintal", "tonne", "box"] = "kg"
    asking_price: Decimal | None = Field(default=None, ge=0, max_digits=12, decimal_places=2)
    location: str = Field(min_length=1, max_length=160)


class CropListingRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    seller_id: int
    category_id: int
    crop_name: str
    description: str | None
    quantity: Decimal
    unit: str
    asking_price: Decimal | None
    currency: str
    location: str
    status: str
    created_at: datetime
    updated_at: datetime
