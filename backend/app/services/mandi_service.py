from __future__ import annotations

from datetime import datetime, timezone
from typing import Any
from uuid import uuid4

import httpx

from app.core.config import get_settings
from app.services.demo_store import store


def quintal_to_kg(price_per_quintal: float) -> float:
    """Convert INR/quintal to INR/kg (1 quintal = 100 kg)."""
    return round(float(price_per_quintal) / 100.0, 2)


def _is_outdated(observed_date: str) -> bool:
    try:
        obs = datetime.strptime(observed_date[:10], "%Y-%m-%d").replace(tzinfo=timezone.utc)
        return (datetime.now(timezone.utc) - obs).days >= 2
    except ValueError:
        return True


def list_observations(
    commodity: str | None = None,
    state: str | None = None,
    district: str | None = None,
) -> list[dict[str, Any]]:
    with store.lock:
        rows = list(store.mandi_observations)
    if commodity:
        q = commodity.lower()
        rows = [r for r in rows if q in r["commodity"].lower()]
    if state:
        s = state.lower()
        rows = [r for r in rows if s in r["state"].lower()]
    if district:
        d = district.lower()
        rows = [r for r in rows if d in r["district"].lower() or d in r["mandi"].lower()]

    enriched = []
    for r in rows:
        modal = float(r["modalPrice"])
        enriched.append(
            {
                **r,
                "minPricePerKg": quintal_to_kg(r["minPrice"]),
                "maxPricePerKg": quintal_to_kg(r["maxPrice"]),
                "modalPricePerKg": quintal_to_kg(modal),
                "isOutdated": _is_outdated(r["observedDate"]),
            }
        )
    return enriched


async def sync_agmarknet_observations(
    commodity: str | None = None,
    state: str | None = None,
) -> dict[str, Any]:
    """Query official data.gov.in AGMARKNET API, or keyless Mandi-API (data.gov.in GODL)."""
    settings = get_settings()
    raw_records: list[dict[str, Any]] = []
    source_label = "AGMARKNET (data.gov.in OGD)"
    live_configured = bool(settings.data_gov_api_key.strip())

    if live_configured:
        url = f"https://api.data.gov.in/resource/{settings.data_gov_mandi_resource_id}"
        params: dict[str, Any] = {
            "api-key": settings.data_gov_api_key.strip(),
            "format": "json",
            "limit": 25,
        }
        if state:
            params["filters[state]"] = state
        if commodity:
            params["filters[commodity]"] = commodity
        try:
            async with httpx.AsyncClient(timeout=10.0) as client:
                resp = await client.get(url, params=params)
                resp.raise_for_status()
                raw_records = resp.json().get("records") or []
        except Exception:
            raw_records = []

    # Keyless fallback/primary via public-apis Mandi Price API (daily data.gov.in GODL snapshot)
    if not raw_records:
        mandi_params: dict[str, Any] = {}
        if commodity:
            mandi_params["commodity"] = commodity
        if state:
            mandi_params["state"] = state
        try:
            async with httpx.AsyncClient(timeout=12.0) as client:
                resp = await client.get("https://mandi-api.onrender.com/v1/prices", params=mandi_params)
                resp.raise_for_status()
                body = resp.json()
                raw_records = (body.get("data") or [])[:40]
                source_label = "AGMARKNET via Mandi-API (data.gov.in GODL)"
                live_configured = True
        except Exception as exc:
            return {
                "status": "cached_fallback",
                "liveSourceConfigured": live_configured,
                "error": str(exc),
                "message": "Live mandi sources unreachable; showing latest cached observations with dates.",
                "records": list_observations(commodity=commodity, state=state),
            }

    now_iso = datetime.now(timezone.utc).isoformat()
    today_str = datetime.now(timezone.utc).strftime("%Y-%m-%d")
    added = 0
    with store.lock:
        for rec in raw_records:
            try:
                modal = float(rec.get("modal_price") or 0)
                min_p = float(rec.get("min_price") or modal)
                max_p = float(rec.get("max_price") or modal)
                if modal <= 0:
                    continue
                obs_date = str(rec.get("arrival_date") or today_str)
                # Normalize DD/MM/YYYY to YYYY-MM-DD if provided by AGMARKNET
                if "/" in obs_date and len(obs_date.split("/")) == 3:
                    d, m, y = obs_date.split("/")
                    obs_date = f"{y}-{m.zfill(2)}-{d.zfill(2)}"

                obs = {
                    "id": f"agm-{rec.get('state','')}-{rec.get('market','')}-{rec.get('commodity','')}-{obs_date}".lower().replace(" ", "-"),
                    "commodity": str(rec.get("commodity") or "Unknown"),
                    "variety": str(rec.get("variety") or "FAQ"),
                    "state": str(rec.get("state") or "India"),
                    "district": str(rec.get("district") or ""),
                    "mandi": str(rec.get("market") or ""),
                    "minPrice": min_p,
                    "maxPrice": max_p,
                    "modalPrice": modal,
                    "unit": "quintal",
                    "observedDate": obs_date,
                    "source": source_label,
                    "lastFetchedAt": now_iso,
                    "demandIndicator": "high" if modal >= max_p * 0.9 else "medium",
                    "trend": "steady",
                    "history": [{"date": obs_date, "modalPrice": modal}],
                }
                existing_idx = next(
                    (i for i, x in enumerate(store.mandi_observations) if x["id"] == obs["id"]),
                    None,
                )
                if existing_idx is not None:
                    store.mandi_observations[existing_idx] = obs
                else:
                    store.mandi_observations.insert(0, obs)
                added += 1
            except (ValueError, TypeError):
                continue
        if added:
            evaluate_price_alerts()
            store.save()

    return {
        "status": "synced",
        "liveSourceConfigured": live_configured,
        "source": source_label,
        "syncedCount": added,
        "lastFetchedAt": now_iso,
        "records": list_observations(commodity=commodity, state=state),
    }


def suggest_selling_price(
    commodity: str,
    district: str | None = None,
    quality_grade: str = "Grade A",
    moisture_percent: float = 12.0,
    distance_km: float = 30.0,
    variety: str | None = None,
) -> dict[str, Any]:
    """Compute transparent suggested selling price range from latest valid mandi observation."""
    matches = list_observations(commodity=commodity, district=district)
    if not matches:
        matches = list_observations(commodity=commodity)
    if not matches:
        return {
            "available": False,
            "commodity": commodity,
            "message": "No cached or live mandi observation found. Farmer may enter a manual price (marked unverified).",
            "manualPriceAllowed": True,
            "manualPriceDisclaimer": "Manual price is not independently verified against AGMARKNET.",
        }

    primary = matches[0]
    modal = float(primary["modalPrice"])
    min_p = float(primary["minPrice"])
    max_p = float(primary["maxPrice"])
    trend = primary.get("trend", "steady")
    outdated = primary["isOutdated"]

    grade_map = {"Premium": 80.0, "Export Grade": 120.0, "Grade A": 40.0, "Grade B": -40.0, "Fair": -60.0}
    quality_adj = grade_map.get(quality_grade, 0.0)
    variety_adj = 30.0 if variety and "premium" in variety.lower() else 0.0
    moisture_adj = -round(max(0.0, moisture_percent - 12.0) * 15.0, 2)
    transport_adj = -round(min(250.0, distance_km * 1.1), 2)
    trend_adj = 40.0 if trend == "rising" else (-40.0 if trend == "falling" else 0.0)
    freshness_note = (
        "Cached observation is >24h old — verify locally before finalizing."
        if outdated
        else "Observation is recent."
    )

    center = modal + quality_adj + variety_adj + moisture_adj + transport_adj + trend_adj
    spread = max(50.0, round((max_p - min_p) * 0.25, 2))
    suggested_min = round(max(min_p * 0.9, center - spread), 2)
    suggested_max = round(max(suggested_min + 40.0, center + spread), 2)

    hindi_trend = {
        "rising": "बाजार में भाव बढ़ रहे हैं",
        "falling": "बाजार में भाव थोड़े नरम हैं",
        "steady": "बाजार में भाव स्थिर हैं",
    }.get(trend, "बाजार भाव सामान्य हैं")

    hindi_summary = (
        f"{primary['mandi']} में {primary['commodity']} का ताजा मॉडल भाव ₹{int(modal)}/क्विंटल "
        f"(₹{quintal_to_kg(modal)}/किलो) है। {hindi_trend}। ग्रेड और दूरी जोड़कर "
        f"सुझाया गया भाव ₹{int(suggested_min)} से ₹{int(suggested_max)}/क्विंटल "
        f"(₹{quintal_to_kg(suggested_min)}–₹{quintal_to_kg(suggested_max)}/किलो) है।"
    )

    nearby = [
        {
            "mandi": m["mandi"],
            "district": m["district"],
            "state": m["state"],
            "modalPrice": m["modalPrice"],
            "modalPricePerKg": m["modalPricePerKg"],
            "observedDate": m["observedDate"],
        }
        for m in list_observations(commodity=commodity)
    ]

    return {
        "available": True,
        "commodity": primary["commodity"],
        "variety": variety or primary["variety"],
        "mandi": primary["mandi"],
        "state": primary["state"],
        "observedDate": primary["observedDate"],
        "source": primary["source"],
        "isOutdated": outdated,
        "freshnessNote": freshness_note,
        "mandiMinPrice": min_p,
        "mandiMaxPrice": max_p,
        "mandiModalPrice": modal,
        "mandiModalPricePerKg": quintal_to_kg(modal),
        "suggestedMinPerQuintal": suggested_min,
        "suggestedMaxPerQuintal": suggested_max,
        "suggestedMinPerKg": quintal_to_kg(suggested_min),
        "suggestedMaxPerKg": quintal_to_kg(suggested_max),
        "breakdown": {
            "baseModalPrice": modal,
            "qualityAdjustment": quality_adj,
            "varietyAdjustment": variety_adj,
            "moistureAdjustment": moisture_adj,
            "estimatedTransportAdjustment": transport_adj,
            "trendAdjustment": trend_adj,
        },
        "trend": trend,
        "demandIndicator": primary.get("demandIndicator", "medium"),
        "hindiExplanation": hindi_summary,
        "disclaimer": "Advisory range only. Final sale price depends on buyer inspection and agreement.",
        "nearbyMandis": nearby,
    }


def evaluate_price_alerts() -> int:
    """Evaluate active price alerts without sending duplicate alerts on the same observation date."""
    triggered = 0
    with store.lock:
        for alert in store.price_alerts:
            if not alert.get("isActive", True):
                continue
            obs = next(
                (
                    m
                    for m in store.mandi_observations
                    if m["commodity"].lower() == alert["commodity"].lower()
                    and alert["mandi"].lower() in m["mandi"].lower()
                ),
                None,
            )
            if not obs:
                continue
            if alert.get("lastTriggeredDate") == obs["observedDate"]:
                continue
            modal = float(obs["modalPrice"])
            threshold = float(alert["thresholdPerQuintal"])
            hit = (alert["direction"] == "above" and modal >= threshold) or (
                alert["direction"] == "below" and modal <= threshold
            )
            if hit:
                alert["lastTriggeredDate"] = obs["observedDate"]
                store.notify_user(
                    alert["userId"],
                    "mandi_alert",
                    f"{obs['commodity']} hit ₹{int(modal)}/qtl at {obs['mandi']}",
                    f"{obs['mandi']} में {obs['commodity']} ₹{int(modal)}/क्विंटल पर पहुंचा",
                    f"Source: {obs['source']} ({obs['observedDate']}).",
                    f"स्रोत: {obs['source']} ({obs['observedDate']})।",
                )
                triggered += 1
        if triggered:
            store.save()
    return triggered


def create_price_alert(
    user_id: str,
    commodity: str,
    mandi: str,
    direction: str,
    threshold_per_quintal: float,
) -> dict[str, Any]:
    with store.lock:
        existing = next(
            (
                a
                for a in store.price_alerts
                if a["userId"] == user_id
                and a["commodity"].lower() == commodity.lower()
                and a["mandi"].lower() == mandi.lower()
                and a["direction"] == direction
                and float(a["thresholdPerQuintal"]) == float(threshold_per_quintal)
            ),
            None,
        )
        if existing:
            return existing

        alert = {
            "id": f"alert-{uuid4().hex[:6]}",
            "userId": user_id,
            "commodity": commodity,
            "mandi": mandi,
            "direction": direction,
            "thresholdPerQuintal": float(threshold_per_quintal),
            "isActive": True,
            "lastTriggeredDate": None,
            "createdAt": datetime.now(timezone.utc).isoformat(),
        }
        store.price_alerts.insert(0, alert)
        evaluate_price_alerts()
        store.save()
        return alert
