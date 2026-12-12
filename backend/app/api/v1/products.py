from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, Query, status
from pydantic import BaseModel, Field, field_validator

from app.core.deps import get_current_user
from app.services.demo_store import _now_iso, store
from app.services.pricing_utils import enrich_product_pricing

router = APIRouter(prefix="/products", tags=["products"])

ALLOWED_UNITS = Literal["kg", "quintal", "ton", "tonne", "piece", "bunch", "bag", "box"]
ALLOWED_GRADES = Literal["Standard", "Good", "Premium", "Grade A", "Export Grade"]
MAX_IMAGE_DATA_CHARS = 4 * 1024 * 1024


def _validate_images(images: list[str] | None) -> list[str] | None:
    if not images:
        return images
    if len(images) > 5:
        raise ValueError("Maximum 5 crop photographs allowed per listing")
    for img in images:
        if not (img.startswith("https://") or img.startswith("http://") or img.startswith("data:image/")):
            raise ValueError("Image must be an HTTP(S) URL or data:image upload")
        if len(img) > MAX_IMAGE_DATA_CHARS:
            raise ValueError("Uploaded image exceeds size limit")
    return images


class ProductCreateRequest(BaseModel):
    catalogueId: str | None = None
    name: str = Field(min_length=2, max_length=200)
    nameHi: str | None = Field(default=None, max_length=200)
    categoryId: str = "cat-veg"
    description: str = ""
    price: float = Field(gt=0)
    minAcceptablePrice: float | None = Field(default=None, gt=0)
    unit: ALLOWED_UNITS = "kg"
    quantity: float = Field(gt=0)
    minOrderQuantity: float = Field(default=1, gt=0)
    grade: ALLOWED_GRADES = "Good"
    harvestDate: str | None = None
    isScheduledHarvest: bool = False
    expectedHarvestDate: str | None = None
    moisturePercent: float | None = Field(default=None, ge=0, le=60)
    packaging: str | None = Field(default=None, max_length=120)
    village: str | None = None
    district: str | None = None
    state: str | None = None
    farmLocation: str | None = None
    deliveryOption: Literal["farmer_delivery", "gaadiconnect", "both"] = "both"
    isOrganic: bool = False
    manualPriceUnverified: bool = False
    images: list[str] | None = None

    @field_validator("images")
    @classmethod
    def check_images(cls, value: list[str] | None) -> list[str] | None:
        return _validate_images(value)


class ProductUpdateRequest(BaseModel):
    name: str | None = Field(default=None, min_length=2, max_length=200)
    nameHi: str | None = None
    description: str | None = None
    price: float | None = Field(default=None, gt=0)
    minAcceptablePrice: float | None = Field(default=None, gt=0)
    unit: ALLOWED_UNITS | None = None
    availableQuantity: float | None = Field(default=None, ge=0)
    grade: ALLOWED_GRADES | None = None
    harvestDate: str | None = None
    isScheduledHarvest: bool | None = None
    expectedHarvestDate: str | None = None
    moisturePercent: float | None = Field(default=None, ge=0, le=60)
    packaging: str | None = Field(default=None, max_length=120)
    village: str | None = None
    district: str | None = None
    state: str | None = None
    deliveryOption: Literal["farmer_delivery", "gaadiconnect", "both"] | None = None
    status: str | None = None
    isOrganic: bool | None = None
    images: list[str] | None = None

    @field_validator("images")
    @classmethod
    def check_images(cls, value: list[str] | None) -> list[str] | None:
        return _validate_images(value)


@router.get("/categories")
def list_categories() -> dict:
    return {"data": store.categories}


@router.get("/catalogue")
def list_catalogue(
    search: str | None = None,
    categoryId: str | None = None,
) -> dict:
    items = store.list_catalogue(search=search, category_id=categoryId)
    return {
        "data": items,
        "count": len(items),
        "notice": "Initial values are indicative sample reference prices until verified against live AGMARKNET/e-NAM data.",
    }


@router.get("/compare")
def compare_farmers_for_product(
    name: str = Query(min_length=1),
    buyerDistrict: str | None = None,
) -> dict:
    q = name.strip().lower()
    all_items = store.list_products(buyer_district=buyerDistrict, sort_by="price_asc")
    matches = [
        p
        for p in all_items
        if q in p["name"].lower()
        or q in (p.get("nameHi") or "").lower()
        or (p.get("catalogueId") or "").lower() == q
    ]
    return {"query": name, "count": len(matches), "data": matches}


@router.get("")
def list_products(
    search: str | None = None,
    categoryId: str | None = None,
    minPrice: float | None = Query(default=None, ge=0),
    maxPrice: float | None = Query(default=None, ge=0),
    isOrganic: bool | None = None,
    verifiedOnly: bool | None = None,
    inStock: bool | None = None,
    farmerId: str | None = None,
    buyerDistrict: str | None = None,
    sortBy: Literal["newest", "price_asc", "price_desc", "distance_asc"] = "newest",
    page: int = Query(default=1, ge=1),
    limit: int = Query(default=36, ge=1, le=100),
) -> dict:
    items = store.list_products(
        search=search,
        category_id=categoryId,
        min_price=minPrice,
        max_price=maxPrice,
        is_organic=isOrganic,
        verified_only=verifiedOnly,
        in_stock=inStock,
        farmer_id=farmerId,
        buyer_district=buyerDistrict,
        sort_by=sortBy,
    )
    total = len(items)
    start = (page - 1) * limit
    page_items = items[start : start + limit]
    total_pages = max(1, (total + limit - 1) // limit)
    return {
        "data": page_items,
        "meta": {
            "total": total,
            "page": page,
            "limit": limit,
            "totalPages": total_pages,
            "hasNext": page < total_pages,
            "hasPrev": page > 1,
        },
    }


@router.get("/{product_id}")
def get_product(product_id: str, buyerDistrict: str | None = None) -> dict:
    product = store.get_product(product_id, buyer_district=buyerDistrict)
    if not product:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Product not found")
    return product


@router.post("", status_code=status.HTTP_201_CREATED)
def create_product(
    payload: ProductCreateRequest,
    user: dict = Depends(get_current_user),
) -> dict:
    if user.get("role") not in ("farmer", "admin"):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only authenticated farmers can create crop listings",
        )
    return store.create_product(user, payload.model_dump())


@router.patch("/{product_id}")
def update_product(
    product_id: str,
    payload: ProductUpdateRequest,
    user: dict = Depends(get_current_user),
) -> dict:
    with store.lock:
        raw = next((p for p in store.products if p["id"] == product_id), None)
        if not raw:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Product not found")
        if raw["farmerId"] != user["id"] and user.get("role") != "admin":
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Only the owning farmer can modify this listing",
            )
        updates = payload.model_dump(exclude_none=True)
        for key, val in updates.items():
            if key == "district":
                raw["farmDistrict"] = val
            elif key == "state":
                raw["farmState"] = val
            else:
                raw[key] = val
        if any(k in updates for k in ("village", "district", "state")):
            raw["farmLocation"] = f"{raw.get('village', '')}, {raw.get('farmDistrict', '')}, {raw.get('farmState', '')}".strip(", ")
        raw["updatedAt"] = _now_iso()
        store.log_audit(user["id"], "product_updated", "product", product_id, {"fields": list(updates.keys())})
        store.save()
        return enrich_product_pricing(raw, store.product_catalogue, store.mandi_observations)


@router.post("/{product_id}/confirm-harvest")
def confirm_scheduled_harvest(
    product_id: str,
    availableQuantity: float | None = Query(default=None, gt=0),
    user: dict = Depends(get_current_user),
) -> dict:
    with store.lock:
        raw = next((p for p in store.products if p["id"] == product_id), None)
        if not raw:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Product not found")
        if raw["farmerId"] != user["id"] and user.get("role") != "admin":
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Only owning farmer can confirm harvest")
        raw["isScheduledHarvest"] = False
        raw["harvestDate"] = _now_iso()[:10]
        if availableQuantity is not None:
            raw["availableQuantity"] = float(availableQuantity)
            raw["quantity"] = float(availableQuantity)
        raw["updatedAt"] = _now_iso()
        store.log_audit(user["id"], "harvest_confirmed", "product", product_id, {"qty": raw["availableQuantity"]})
        store.save()
        return enrich_product_pricing(raw, store.product_catalogue, store.mandi_observations)


@router.delete("/{product_id}")
def delete_product(product_id: str, user: dict = Depends(get_current_user)) -> dict[str, str]:
    with store.lock:
        idx = next((i for i, p in enumerate(store.products) if p["id"] == product_id), None)
        if idx is None:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Product not found")
        if store.products[idx]["farmerId"] != user["id"] and user.get("role") != "admin":
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Only the owning farmer can delete this listing",
            )
        store.products.pop(idx)
        store.log_audit(user["id"], "product_deleted", "product", product_id, {})
        store.save()
    return {"status": "deleted"}
