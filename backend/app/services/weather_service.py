from __future__ import annotations

from datetime import datetime, timezone
from typing import Any

import httpx

from app.core.config import get_settings
from app.services.demo_store import store

DISTRICT_COORDS: dict[str, tuple[float, float, str]] = {
    "nashik": (19.9975, 73.7898, "Nashik, Maharashtra"),
    "pune": (18.5204, 73.8567, "Pune, Maharashtra"),
    "kolar": (13.1362, 78.1291, "Kolar, Karnataka"),
    "sehore": (23.2030, 77.0844, "Sehore, Madhya Pradesh"),
    "agra": (27.1767, 78.0081, "Agra, Uttar Pradesh"),
    "sangli": (16.8524, 74.5815, "Sangli, Maharashtra"),
    "ratnagiri": (16.9902, 73.3120, "Ratnagiri, Maharashtra"),
}


def _build_advisories(
    temp_max: float,
    rain_sum: float,
    crop: str = "Onion",
) -> list[dict[str, str]]:
    alerts: list[dict[str, str]] = []
    if rain_sum >= 20.0:
        alerts.append(
            {
                "severity": "warning",
                "type": "heavy_rain",
                "titleEn": f"Heavy Rainfall Alert ({rain_sum:.1f} mm expected)",
                "titleHi": f"भारी बारिश की चेतावनी ({rain_sum:.1f} मिमी अनुमानित)",
                "adviceEn": "Delay open-field drying and cover harvested produce with tarpaulin.",
                "adviceHi": "खुले खेत में सुखाना टालें और कटी हुई फसल को तिरपाल से ढकें।",
            }
        )
    if temp_max >= 38.0:
        alerts.append(
            {
                "severity": "warning",
                "type": "heat_alert",
                "titleEn": f"High Heat Alert (Max {temp_max:.1f}°C)",
                "titleHi": f"तेज गर्मी की चेतावनी (अधिकतम {temp_max:.1f}°C)",
                "adviceEn": "Harvest early morning before 9 AM and irrigate in the evening.",
                "adviceHi": "सुबह 9 बजे से पहले कटाई करें और शाम को हल्की सिंचाई करें।",
            }
        )
    alerts.append(
        {
            "severity": "info",
            "type": "crop_reminder",
            "titleEn": f"Seasonal {crop} Harvest & Storage Check",
            "titleHi": f"{crop} कटाई और भंडारण सलाह",
            "adviceEn": "Sort Grade A produce separately and keep moisture under 12% before weighing.",
            "adviceHi": "ग्रेड A उपज अलग छांटें और तौल से पहले नमी 12% से कम रखें।",
        }
    )
    return alerts


async def get_weather_forecast(district: str = "Nashik", crop: str = "Onion") -> dict[str, Any]:
    key = district.strip().lower()
    lat, lon, label = DISTRICT_COORDS.get(key, DISTRICT_COORDS["nashik"])
    settings = get_settings()

    params = {
        "latitude": lat,
        "longitude": lon,
        "current": "temperature_2m,relative_humidity_2m,precipitation,wind_speed_10m",
        "daily": "temperature_2m_max,temperature_2m_min,precipitation_sum,precipitation_probability_max",
        "forecast_days": 3,
        "timezone": "Asia/Kolkata",
    }

    try:
        async with httpx.AsyncClient(timeout=8.0) as client:
            resp = await client.get(settings.open_meteo_base_url, params=params)
            resp.raise_for_status()
            data = resp.json()

        current = data.get("current", {})
        daily = data.get("daily", {})
        temp_c = float(current.get("temperature_2m", 29.0))
        humidity = float(current.get("relative_humidity_2m", 55.0))
        wind = float(current.get("wind_speed_10m", 8.0))
        max_temps = daily.get("temperature_2m_max", [31.0])
        min_temps = daily.get("temperature_2m_min", [19.0])
        rains = daily.get("precipitation_sum", [0.0])
        dates = daily.get("time", [])

        payload = {
            "location": label,
            "latitude": lat,
            "longitude": lon,
            "source": "Open-Meteo Live Weather API",
            "isCached": False,
            "fetchedAt": datetime.now(timezone.utc).isoformat(),
            "current": {
                "temperatureC": temp_c,
                "humidityPercent": humidity,
                "windKmh": wind,
                "precipitationMm": float(current.get("precipitation", 0.0)),
            },
            "daily": [
                {
                    "date": dates[i] if i < len(dates) else "",
                    "tempMaxC": max_temps[i] if i < len(max_temps) else temp_c,
                    "tempMinC": min_temps[i] if i < len(min_temps) else temp_c - 8,
                    "rainMm": rains[i] if i < len(rains) else 0.0,
                }
                for i in range(min(3, len(max_temps)))
            ],
            "advisories": _build_advisories(
                float(max_temps[0] if max_temps else temp_c),
                float(rains[0] if rains else 0.0),
                crop=crop,
            ),
        }
        with store.lock:
            store.weather_cache[key] = payload
            store.save()
        return payload
    except Exception:
        with store.lock:
            cached = store.weather_cache.get(key)
        if cached:
            return {
                **cached,
                "isCached": True,
                "source": f"{cached.get('source', 'Open-Meteo')} (Cached — Offline)",
            }
        return {
            "location": label,
            "latitude": lat,
            "longitude": lon,
            "source": "Weather Provider Unreachable (No Live Forecast)",
            "isCached": True,
            "fetchedAt": None,
            "current": None,
            "daily": [],
            "advisories": _build_advisories(30.0, 0.0, crop=crop),
            "notice": "Unable to reach Open-Meteo right now. No fabricated forecast is shown.",
        }
