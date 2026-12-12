from typing import Literal

from fastapi import APIRouter, Depends, Query
from pydantic import BaseModel, Field

from app.core.deps import get_current_user
from app.services.demo_store import store
from app.services.mandi_service import (
    create_price_alert,
    list_observations,
    suggest_selling_price,
    sync_agmarknet_observations,
)

router = APIRouter(prefix="/mandi", tags=["mandi"])


class PriceAlertCreateRequest(BaseModel):
    commodity: str = Field(min_length=2)
    mandi: str = Field(min_length=2)
    direction: Literal["above", "below"] = "above"
    thresholdPerQuintal: float = Field(gt=0)


@router.get("/prices")
def list_mandi_prices(
    commodity: str | None = None,
    state: str | None = None,
    district: str | None = None,
) -> dict:
    return {
        "data": store.mandi_prices,
        "observations": list_observations(commodity=commodity, state=state, district=district),
        "sources": [
            {
                "name": "AGMARKNET / data.gov.in OGD",
                "url": "https://data.gov.in/resource/9ef84268-d588-465a-a308-a864a43d0070",
                "integrationType": "Official REST API (requires DATA_GOV_API_KEY) + cached snapshot fallback",
            },
            {
                "name": "e-NAM Portal",
                "url": "https://www.enam.gov.in/web/trading-details",
                "integrationType": "No public third-party REST API; institutional SFAC/PoP onboarding required",
            },
        ],
    }


@router.post("/sync")
async def sync_mandi(
    commodity: str | None = None,
    state: str | None = None,
    _: dict = Depends(get_current_user),
) -> dict:
    return await sync_agmarknet_observations(commodity=commodity, state=state)


@router.get("/suggest-price")
def get_suggested_price(
    commodity: str = Query(min_length=1),
    district: str | None = None,
    qualityGrade: str = "Grade A",
    moisturePercent: float = Query(default=12.0, ge=0, le=60),
    distanceKm: float = Query(default=30.0, ge=0, le=2000),
    variety: str | None = None,
) -> dict:
    return suggest_selling_price(
        commodity=commodity,
        district=district,
        quality_grade=qualityGrade,
        moisture_percent=moisturePercent,
        distance_km=distanceKm,
        variety=variety,
    )


@router.get("/alerts")
def list_price_alerts(user: dict = Depends(get_current_user)) -> dict:
    with store.lock:
        items = [a for a in store.price_alerts if a["userId"] == user["id"]]
    return {"data": items}


@router.post("/alerts")
def add_price_alert(
    payload: PriceAlertCreateRequest,
    user: dict = Depends(get_current_user),
) -> dict:
    return create_price_alert(
        user_id=user["id"],
        commodity=payload.commodity,
        mandi=payload.mandi,
        direction=payload.direction,
        threshold_per_quintal=payload.thresholdPerQuintal,
    )


@router.delete("/alerts/{alert_id}")
def delete_price_alert(alert_id: str, user: dict = Depends(get_current_user)) -> dict[str, str]:
    with store.lock:
        idx = next(
            (i for i, a in enumerate(store.price_alerts) if a["id"] == alert_id and a["userId"] == user["id"]),
            None,
        )
        if idx is not None:
            store.price_alerts.pop(idx)
            store.save()
    return {"status": "deleted"}
