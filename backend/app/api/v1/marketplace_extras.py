from __future__ import annotations

from typing import Any, Literal
from uuid import uuid4

from fastapi import APIRouter, Depends, HTTPException, Query, status
from pydantic import BaseModel, Field

from app.core.deps import get_current_user, get_optional_user
from app.services.demo_store import _now_iso, store

router = APIRouter(prefix="/marketplace", tags=["marketplace"])


class FavoriteCreateRequest(BaseModel):
    targetType: Literal["product", "farmer"] = "product"
    targetId: str = Field(min_length=2, max_length=120)
    label: str | None = Field(default=None, max_length=160)


class SavedSearchCreateRequest(BaseModel):
    query: str = Field(default="", max_length=120)
    categoryId: str | None = None
    maxPrice: float | None = Field(default=None, gt=0)
    district: str | None = None
    priceAlertEnabled: bool = False


class ReviewCreateRequest(BaseModel):
    farmerId: str = Field(min_length=2)
    productId: str | None = None
    orderId: str | None = None
    rating: int = Field(ge=1, le=5)
    qualityRating: int = Field(default=5, ge=1, le=5)
    deliveryRating: int = Field(default=5, ge=1, le=5)
    comment: str = Field(min_length=4, max_length=600)


class ReviewReportRequest(BaseModel):
    reason: str = Field(min_length=4, max_length=300)


@router.get("/favorites")
def list_favorites(user: dict = Depends(get_current_user)) -> dict:
    with store.lock:
        items = [f for f in store.favorites if f["userId"] == user["id"]]
    return {"data": items}


@router.post("/favorites", status_code=status.HTTP_201_CREATED)
def add_favorite(payload: FavoriteCreateRequest, user: dict = Depends(get_current_user)) -> dict:
    with store.lock:
        existing = next(
            (
                f
                for f in store.favorites
                if f["userId"] == user["id"]
                and f["targetType"] == payload.targetType
                and f["targetId"] == payload.targetId
            ),
            None,
        )
        if existing:
            return existing
        fav = {
            "id": f"fav-{uuid4().hex[:6]}",
            "userId": user["id"],
            "targetType": payload.targetType,
            "targetId": payload.targetId,
            "label": payload.label or payload.targetId,
            "createdAt": _now_iso(),
        }
        store.favorites.insert(0, fav)
        store.save()
        return fav


@router.delete("/favorites/{fav_id}")
def remove_favorite(fav_id: str, user: dict = Depends(get_current_user)) -> dict[str, str]:
    with store.lock:
        idx = next(
            (
                i
                for i, f in enumerate(store.favorites)
                if f["userId"] == user["id"] and (f["id"] == fav_id or f["targetId"] == fav_id)
            ),
            None,
        )
        if idx is not None:
            store.favorites.pop(idx)
            store.save()
    return {"status": "deleted"}


@router.get("/saved-searches")
def list_saved_searches(user: dict = Depends(get_current_user)) -> dict:
    with store.lock:
        items = [s for s in store.saved_searches if s["userId"] == user["id"]]
    return {"data": items}


@router.post("/saved-searches", status_code=status.HTTP_201_CREATED)
def create_saved_search(
    payload: SavedSearchCreateRequest, user: dict = Depends(get_current_user)
) -> dict:
    with store.lock:
        item = {
            "id": f"srch-{uuid4().hex[:6]}",
            "userId": user["id"],
            "query": payload.query.strip(),
            "categoryId": payload.categoryId,
            "maxPrice": payload.maxPrice,
            "district": payload.district,
            "priceAlertEnabled": payload.priceAlertEnabled,
            "createdAt": _now_iso(),
        }
        store.saved_searches.insert(0, item)
        store.save()
        return item


@router.delete("/saved-searches/{search_id}")
def delete_saved_search(search_id: str, user: dict = Depends(get_current_user)) -> dict[str, str]:
    with store.lock:
        idx = next(
            (i for i, s in enumerate(store.saved_searches) if s["id"] == search_id and s["userId"] == user["id"]),
            None,
        )
        if idx is not None:
            store.saved_searches.pop(idx)
            store.save()
    return {"status": "deleted"}


@router.get("/recommendations")
def get_crop_recommendations(
    buyerDistrict: str | None = None,
    limit: int = Query(default=6, ge=1, le=20),
    viewer: dict | None = Depends(get_optional_user),
) -> dict:
    """Explainable rule-based crop recommendations using location, favorites, order history, and price fairness."""
    district = buyerDistrict or (viewer.get("district") if viewer else None) or "Pune"
    items = store.list_products(in_stock=True, buyer_district=district)

    fav_ids: set[str] = set()
    past_crops: set[str] = set()
    if viewer:
        with store.lock:
            fav_ids = {f["targetId"] for f in store.favorites if f["userId"] == viewer["id"]}
            for ord_row in store.orders:
                if ord_row["buyerId"] == viewer["id"]:
                    for it in ord_row.get("items", []):
                        past_crops.add(str(it.get("productName", "")).lower())

    scored: list[tuple[float, dict[str, Any]]] = []
    for prod in items:
        score = 10.0
        reasons_en: list[str] = []
        reasons_hi: list[str] = []

        dist = prod.get("distanceKm")
        if dist is not None and dist <= 180:
            score += max(1.0, 25.0 - dist / 10.0)
            reasons_en.append(f"Nearby farm (~{dist} km)")
            reasons_hi.append(f"पास का खेत (~{dist} किमी)")

        if prod.get("farmerVerified"):
            score += 8.0
        if prod.get("farmerId") in fav_ids or prod["id"] in fav_ids:
            score += 15.0
            reasons_en.append("Matches your favorites")
            reasons_hi.append("आपकी पसंदीदा सूची से मेल")
        if prod["name"].lower() in past_crops:
            score += 12.0
            reasons_en.append("Matches previous purchases")
            reasons_hi.append("पिछली खरीदारी के अनुसार")

        sug = prod.get("suggestedSellingPrice") or {}
        if sug.get("available") and sug.get("maxPerUnit") and prod["price"] <= sug["maxPerUnit"]:
            score += 10.0
            reasons_en.append("Fair price within mandi band")
            reasons_hi.append("मंडी दायरे में उचित दाम")

        if not reasons_en:
            reasons_en.append(f"Fresh {prod.get('grade', 'Good')} grade stock")
            reasons_hi.append(f"ताज़ा {prod.get('grade', 'Good')} ग्रेड स्टॉक")

        scored.append(
            (
                score,
                {
                    **prod,
                    "recommendationScore": round(score, 1),
                    "reasonEn": " · ".join(reasons_en[:2]),
                    "reasonHi": " · ".join(reasons_hi[:2]),
                },
            )
        )

    scored.sort(key=lambda pair: pair[0], reverse=True)
    return {
        "district": district,
        "algorithm": "Explainable rule-based scoring (distance + favorites + history + mandi parity)",
        "data": [p for _, p in scored[:limit]],
    }


@router.get("/reviews/{farmer_id}")
def list_farmer_reviews(farmer_id: str) -> dict:
    with store.lock:
        rows = [r for r in store.reviews if r["farmerId"] == farmer_id and not r.get("isHidden")]
    avg = round(sum(r["rating"] for r in rows) / len(rows), 2) if rows else 5.0
    return {"farmerId": farmer_id, "averageRating": avg, "count": len(rows), "data": rows}


@router.post("/reviews", status_code=status.HTTP_201_CREATED)
def submit_review(payload: ReviewCreateRequest, user: dict = Depends(get_current_user)) -> dict:
    if payload.farmerId == user["id"]:
        raise HTTPException(status_code=400, detail="Cannot review your own seller account")

    with store.lock:
        if payload.orderId and any(
            r.get("orderId") == payload.orderId and r["buyerId"] == user["id"] for r in store.reviews
        ):
            raise HTTPException(status_code=409, detail="You have already reviewed this order")

        if not payload.orderId and any(
            r["farmerId"] == payload.farmerId
            and r["buyerId"] == user["id"]
            and r.get("productId") == payload.productId
            for r in store.reviews
        ):
            raise HTTPException(status_code=409, detail="Duplicate review for this listing is not allowed")

        verified_purchase = any(
            o["buyerId"] == user["id"] and o["farmerId"] == payload.farmerId
            for o in store.orders
        )
        review = {
            "id": f"rev-{uuid4().hex[:6]}",
            "farmerId": payload.farmerId,
            "productId": payload.productId,
            "orderId": payload.orderId,
            "buyerId": user["id"],
            "buyerName": user["name"],
            "rating": payload.rating,
            "qualityRating": payload.qualityRating,
            "deliveryRating": payload.deliveryRating,
            "comment": payload.comment,
            "verifiedPurchase": verified_purchase,
            "reportedCount": 0,
            "isHidden": False,
            "createdAt": _now_iso(),
        }
        store.reviews.insert(0, review)
        farmer_reviews = [r for r in store.reviews if r["farmerId"] == payload.farmerId and not r.get("isHidden")]
        avg = round(sum(r["rating"] for r in farmer_reviews) / len(farmer_reviews), 2)
        for p in store.products:
            if p["farmerId"] == payload.farmerId:
                p["farmerRating"] = avg
                p["farmerReviewCount"] = len(farmer_reviews)
        store.log_audit(user["id"], "review_submitted", "review", review["id"], {"farmerId": payload.farmerId})
        store.save()
        return review


@router.post("/reviews/{review_id}/report")
def report_review(
    review_id: str,
    payload: ReviewReportRequest,
    user: dict = Depends(get_current_user),
) -> dict:
    with store.lock:
        rev = next((r for r in store.reviews if r["id"] == review_id), None)
        if not rev:
            raise HTTPException(status_code=404, detail="Review not found")
        rev["reportedCount"] = int(rev.get("reportedCount", 0)) + 1
        store.log_audit(user["id"], "review_reported", "review", review_id, {"reason": payload.reason})
        store.save()
        return {"status": "reported", "reportedCount": rev["reportedCount"]}
