from __future__ import annotations

import re
from typing import Any

import httpx
from fastapi import APIRouter, HTTPException, Query, status

router = APIRouter(prefix="/geo", tags=["geo"])

_PINCODE_CACHE: dict[str, dict[str, Any]] = {}
_GEO_CACHE: dict[str, list[dict[str, Any]]] = {}


@router.get("/pincode/{pincode}")
async def lookup_pincode(pincode: str) -> dict[str, Any]:
    """Lookup Indian village/taluk/district/state via India Post PostalPinCode public API."""
    clean = pincode.strip()
    if not re.fullmatch(r"\d{6}", clean):
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="PIN code must be exactly 6 digits",
        )

    if clean in _PINCODE_CACHE:
        return _PINCODE_CACHE[clean]

    url = f"https://api.postalpincode.in/pincode/{clean}"
    try:
        async with httpx.AsyncClient(timeout=8.0) as client:
            resp = await client.get(url)
            resp.raise_for_status()
            payload = resp.json()
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="India Post PIN code service is temporarily unavailable",
        ) from exc

    if not isinstance(payload, list) or not payload or payload[0].get("Status") != "Success":
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"No post office found for PIN code {clean}",
        )

    offices = payload[0].get("PostOffice") or []
    if not offices:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="PIN code returned empty list")

    first = offices[0]
    result = {
        "pincode": clean,
        "district": first.get("District") or "",
        "state": first.get("State") or "",
        "block": first.get("Block") or "",
        "region": first.get("Region") or "",
        "villageSuggestions": [str(o.get("Name")) for o in offices if o.get("Name")][:12],
        "source": "India Post PostalPinCode Public API",
    }
    _PINCODE_CACHE[clean] = result
    return result


@router.get("/geocode")
async def geocode_india_place(q: str = Query(min_length=2, max_length=120)) -> dict[str, Any]:
    """Geocode an Indian village/mandi/town via OpenStreetMap Nominatim."""
    key = q.strip().lower()
    if key in _GEO_CACHE:
        return {"query": q, "results": _GEO_CACHE[key], "source": "OpenStreetMap Nominatim"}

    params = {
        "q": q.strip(),
        "countrycodes": "in",
        "format": "jsonv2",
        "addressdetails": 1,
        "limit": 5,
    }
    headers = {"User-Agent": "KisanConnect/2.0 (https://github.com/Rishi-Tomarji/KisanConnect)"}
    try:
        async with httpx.AsyncClient(timeout=8.0) as client:
            resp = await client.get("https://nominatim.openstreetmap.org/search", params=params, headers=headers)
            resp.raise_for_status()
            rows = resp.json()
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Nominatim geocoding service temporarily unavailable",
        ) from exc

    results = []
    for row in rows if isinstance(rows, list) else []:
        addr = row.get("address") or {}
        results.append(
            {
                "name": row.get("name") or q.strip(),
                "displayName": row.get("display_name") or "",
                "lat": float(row["lat"]),
                "lon": float(row["lon"]),
                "district": addr.get("state_district") or addr.get("county") or "",
                "state": addr.get("state") or "",
            }
        )
    _GEO_CACHE[key] = results
    return {"query": q, "results": results, "source": "OpenStreetMap Nominatim"}
