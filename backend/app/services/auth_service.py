from fastapi import HTTPException, status

from app.core.security import TokenError, verify_token
from app.services.demo_store import store


class AuthService:
    """Authentication helpers backed by the demo store."""

    @staticmethod
    def get_user_from_token(token: str) -> dict:
        try:
            payload = verify_token(token)
        except TokenError as exc:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail=str(exc),
            ) from exc

        user = store.get_user(str(payload.get("sub", "")))
        if not user:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="User not found",
            )
        return user
