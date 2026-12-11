from fastapi import APIRouter

from app.db.session import verify_database_connection
from app.schemas.health import HealthResponse

router = APIRouter()


@router.get("/health", response_model=HealthResponse, summary="Check API and database")
def health_check() -> HealthResponse:
    verify_database_connection()
    return HealthResponse(status="ok", database="connected")
