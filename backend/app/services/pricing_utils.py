from __future__ import annotations

import math
from datetime import datetime, timezone
from typing import Any

from app.services.catalogue_data import find_catalogue_item

DISTRICT_COORDS_EXT: dict[str, tuple[float, float]] = {
    "nashik": (19.9975, 73.7898),
    "pune": (18.5204, 73.8567),
    "mumbai": (19.0760, 72.8777),
    "navi mumbai": (19.0330, 73.0297),
    "kolar": (13.1362, 78.1291),
    "bengaluru": (12.9716, 77.5946),
    "sehore": (23.2030, 77.0844),
    "indore": (22.7196, 75.8577),
    "agra": (27.1767, 78.0081),
    "barabanki": (26.9240, 81.1856),
    "sangli": (16.8524, 74.5815),
    "ratnagiri": (16.9902, 73.3120),
    "nagpur": (21.1458, 79.0882),
}


def convert_price_units(price: float, unit: str) -> tuple[float | None, float | None]:
    """Return (price_per_kg, price_per_quintal) for weight-based units."""
    u = unit.lower()
    if u == "kg":
        return round(price, 2), round(price * 100.0, 2)
    if u == "quintal":
        return round(price / 100.0, 2), round(price, 2)
    if u in ("ton", "tonne"):
        return round(price / 1000.0, 2), round(price / 10.0, 2)
    if u == "bag":
        return round(price / 50.0, 2), round(price * 2.0, 2)
    return None, None


UNIT_WEIGHT_KG: dict[str, float] = {
    "kg": 1.0,
    "quintal": 100.0,
    "ton": 1000.0,
    "tonne": 1000.0,
    "bag": 50.0,
}


def convert_between_units(amount: float, from_unit: str, to_unit: str) -> float | None:
    """Convert a weight quantity between kg, quintal, ton, and bag (50 kg)."""
    fu = from_unit.lower()
    tu = to_unit.lower()
    if fu == tu:
        return round(amount, 4)
    from_kg = UNIT_WEIGHT_KG.get(fu)
    to_kg = UNIT_WEIGHT_KG.get(tu)
    if from_kg is None or to_kg is None:
        return None
    return round((amount * from_kg) / to_kg, 4)


def compute_district_distance_km(district_a: str | None, district_b: str | None) -> float | None:
    if not district_a or not district_b:
        return None
    ca = DISTRICT_COORDS_EXT.get(district_a.strip().lower())
    cb = DISTRICT_COORDS_EXT.get(district_b.strip().lower())
    if not ca or not cb:
        return None
    r = 6371.0
    lat1, lon1 = math.radians(ca[0]), math.radians(ca[1])
    lat2, lon2 = math.radians(cb[0]), math.radians(cb[1])
    dlat = lat2 - lat1
    dlon = lon2 - lon1
    a = math.sin(dlat / 2) ** 2 + math.cos(lat1) * math.cos(lat2) * math.sin(dlon / 2) ** 2
    return round(2 * r * math.asin(math.sqrt(a)), 1)


def _is_stale(date_str: str | None) -> bool:
    if not date_str:
        return True
    try:
        obs = datetime.strptime(date_str[:10], "%Y-%m-%d").replace(tzinfo=timezone.utc)
        return (datetime.now(timezone.utc) - obs).days >= 2
    except ValueError:
        return True


def enrich_product_pricing(
    product: dict[str, Any],
    catalogue: list[dict[str, Any]],
    mandi_observations: list[dict[str, Any]],
    buyer_district: str | None = None,
) -> dict[str, Any]:
    """Attach the 3 differentiated prices + optional distance without altering farmer's price."""
    farmer_amount = float(product["price"])
    unit = product.get("unit", "quintal")
    farmer_per_kg, farmer_per_qtl = convert_price_units(farmer_amount, unit)

    # 1. Mandi Reference Price (prefer live/cached AGMARKNET observation, else indicative catalogue)
    prod_name = product.get("name", "")
    obs = next(
        (
            m
            for m in mandi_observations
            if m["commodity"].lower() in prod_name.lower()
            or prod_name.lower() in m["commodity"].lower()
        ),
        None,
    )
    cat_item = find_catalogue_item(product.get("catalogueId") or prod_name, catalogue)

    if obs:
        ref_qtl = float(obs["modalPrice"])
        ref_kg = round(ref_qtl / 100.0, 2)
        is_live = "AGMARKNET (data.gov.in OGD)" in obs["source"] or "e-NAM" in obs["source"]
        mandi_ref = {
            "available": True,
            "perKg": ref_kg,
            "perQuintal": ref_qtl,
            "rangeDisplay": f"₹{obs['minPrice']:g}–{obs['maxPrice']:g}/qtl (₹{round(obs['minPrice']/100, 2)}–{round(obs['maxPrice']/100, 2)}/kg)",
            "mandiName": obs["mandi"],
            "district": obs["district"],
            "state": obs["state"],
            "source": obs["source"],
            "isLiveVerified": is_live,
            "isStale": (not is_live) or _is_stale(obs.get("observedDate")),
            "lastUpdated": obs.get("lastFetchedAt") or obs.get("observedDate"),
            "observedDate": obs.get("observedDate"),
        }
        base_for_unit = ref_kg if unit in ("kg", "piece", "bunch") else (
            ref_qtl * 10.0 if unit in ("ton", "tonne") else (ref_qtl / 2.0 if unit == "bag" else ref_qtl)
        )
    elif cat_item:
        ref_kg = cat_item.get("referencePerKg")
        ref_qtl = cat_item.get("referencePerQuintal")
        mandi_ref = {
            "available": True,
            "perKg": ref_kg,
            "perQuintal": ref_qtl,
            "rangeDisplay": cat_item["referenceDisplay"],
            "mandiName": cat_item["mandiName"],
            "district": cat_item["district"],
            "state": cat_item["state"],
            "source": cat_item["source"],
            "isLiveVerified": bool(cat_item.get("isLiveVerified", False)),
            "isStale": True,
            "lastUpdated": cat_item["lastUpdated"],
            "observedDate": cat_item["observedDate"],
        }
        base_for_unit = (
            float(cat_item["referenceModalPerUnit"])
            if unit == cat_item["defaultUnit"]
            else (
                float(ref_kg)
                if unit == "kg" and ref_kg
                else (float(ref_qtl) if unit == "quintal" and ref_qtl else float(cat_item["referenceModalPerUnit"]))
            )
        )
    else:
        mandi_ref = {
            "available": False,
            "perKg": None,
            "perQuintal": None,
            "rangeDisplay": "No reference available",
            "mandiName": "N/A",
            "district": product.get("farmDistrict", ""),
            "state": product.get("farmState", ""),
            "source": "Manual Farmer Price (Not Independently Verified)",
            "isLiveVerified": False,
            "isStale": True,
            "lastUpdated": product.get("updatedAt"),
            "observedDate": None,
        }
        base_for_unit = None

    # 2. Suggested Selling Price (optional advisory range based on quality & transport)
    grade = product.get("grade", "Good")
    grade_mult = {"Premium": 1.05, "Export Grade": 1.08, "Good": 1.02, "Grade A": 1.02, "Standard": 1.0}.get(grade, 1.0)
    if base_for_unit is not None:
        center = base_for_unit * grade_mult
        suggested_min = round(center * 0.96, 2)
        suggested_max = round(center * 1.06, 2)
        suggested = {
            "available": True,
            "minPerUnit": suggested_min,
            "maxPerUnit": suggested_max,
            "unit": unit,
            "note": f"Advisory range based on {mandi_ref['source']} + {grade} quality",
        }
    else:
        suggested = {"available": False, "minPerUnit": None, "maxPerUnit": None, "unit": unit, "note": "Manual price entry"}

    # 3. Farmer Selling Price (always preserved untouched!)
    farmer_selling = {
        "amount": farmer_amount,
        "unit": unit,
        "pricePerKg": farmer_per_kg,
        "pricePerQuintal": farmer_per_qtl,
        "controlledByFarmer": True,
    }

    distance_km = compute_district_distance_km(buyer_district, product.get("farmDistrict"))

    return {
        **product,
        "nameHi": product.get("nameHi") or (cat_item["nameHi"] if cat_item else product["name"]),
        "mandiReferencePrice": mandi_ref,
        "suggestedSellingPrice": suggested,
        "farmerSellingPrice": farmer_selling,
        "distanceKm": distance_km,
    }
