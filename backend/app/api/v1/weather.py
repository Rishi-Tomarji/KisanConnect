from fastapi import APIRouter

from app.services.weather_service import DISTRICT_COORDS, get_weather_forecast

router = APIRouter(prefix="/weather", tags=["weather"])


@router.get("")
async def fetch_weather(district: str = "Nashik", crop: str = "Onion") -> dict:
    return await get_weather_forecast(district=district, crop=crop)


@router.get("/districts")
def list_supported_districts() -> dict:
    return {
        "data": [
            {"key": k, "label": v[2], "latitude": v[0], "longitude": v[1]}
            for k, v in DISTRICT_COORDS.items()
        ]
    }
