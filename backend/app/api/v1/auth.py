from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials
from pydantic import BaseModel, EmailStr, Field

from app.core.config import get_settings
from app.core.deps import bearer_scheme, get_current_user
from app.core.security import TokenError, create_access_token, verify_token
from app.services.demo_store import store

router = APIRouter(prefix="/auth", tags=["auth"])


class LoginRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=1)


class RegisterRequest(BaseModel):
    name: str = Field(min_length=2, max_length=120)
    email: EmailStr
    password: str = Field(min_length=6)
    role: Literal["farmer", "consumer", "transport"] = "farmer"
    phone: str | None = None
    village: str | None = None
    district: str | None = None
    state: str | None = None
    preferredLanguage: Literal["hi", "en"] = "hi"


class DemoLoginRequest(BaseModel):
    role: Literal["farmer", "consumer", "transport", "admin"] = "farmer"
    userId: str | None = None


class RefreshRequest(BaseModel):
    refreshToken: str


class LanguagePrefRequest(BaseModel):
    preferredLanguage: Literal["hi", "en"]


class ProfileUpdateRequest(BaseModel):
    name: str | None = Field(default=None, min_length=2, max_length=120)
    phone: str | None = Field(default=None, max_length=24)
    village: str | None = Field(default=None, max_length=120)
    district: str | None = Field(default=None, max_length=120)
    state: str | None = Field(default=None, max_length=120)
    preferredLanguage: Literal["hi", "en"] | None = None


class ChangePasswordRequest(BaseModel):
    currentPassword: str = Field(min_length=1)
    newPassword: str = Field(min_length=8, max_length=128)


@router.get("/capabilities")
def auth_capabilities() -> dict:
    settings = get_settings()
    return {
        "demoLoginEnabled": settings.demo_login_enabled,
        "databaseBackend": "postgresql" if store.pg_active else "local_fallback",
        "environment": settings.app_env,
    }


@router.get("/demo-directory")
def list_demo_directory() -> dict:
    with store.lock:
        demo_users = [u for u in store.users.values() if u.get("isDemo", False)]
        farmers = [u for u in demo_users if u["role"] == "farmer"]
        buyers = [u for u in demo_users if u["role"] == "consumer"]
        others = [u for u in demo_users if u["role"] in ("transport", "admin")]
    return {
        "notice": "All demo profiles and villages below are clearly labelled fictional demo data. Configure your real village in your profile.",
        "farmers": farmers,
        "buyers": buyers,
        "others": others,
    }


@router.post("/login")
def login(payload: LoginRequest) -> dict:
    result = store.authenticate(payload.email, payload.password)
    if not result:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password",
        )
    user, tokens = result
    return {"user": user, "tokens": tokens}


@router.post("/demo-login")
def demo_login(payload: DemoLoginRequest) -> dict:
    if not get_settings().demo_login_enabled:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Demo login is disabled in production",
        )
    result = store.demo_login(payload.role, user_id=payload.userId)
    if not result:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Demo account not available",
        )
    user, tokens = result
    return {"user": user, "tokens": tokens}


@router.post("/register", status_code=status.HTTP_201_CREATED)
def register(payload: RegisterRequest) -> dict:
    try:
        user, tokens = store.register(
            name=payload.name,
            email=payload.email,
            password=payload.password,
            role=payload.role,
            phone=payload.phone,
            village=payload.village,
            district=payload.district,
            state=payload.state,
            preferred_language=payload.preferredLanguage,
        )
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc
    return {"user": user, "tokens": tokens}


@router.post("/refresh")
def refresh_token(payload: RefreshRequest) -> dict:
    try:
        decoded = verify_token(payload.refreshToken, token_type="refresh")
    except TokenError as exc:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail=str(exc)) from exc
    if store.is_token_revoked(decoded.get("jti")):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Refresh token revoked")
    user = store.get_user(str(decoded.get("sub", "")))
    if not user or not user.get("isActive", True):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="User unavailable")
    return {
        "accessToken": create_access_token({"sub": user["id"], "role": user["role"], "email": user["email"]}),
        "refreshToken": payload.refreshToken,
        "expiresIn": 86400,
        "tokenType": "Bearer",
    }


@router.get("/me")
def get_me(user: dict = Depends(get_current_user)) -> dict:
    return {"user": user}


@router.patch("/me")
def update_me(
    payload: ProfileUpdateRequest,
    user: dict = Depends(get_current_user),
) -> dict:
    updated = store.update_user_profile(user["id"], payload.model_dump(exclude_none=True))
    if not updated:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found")
    return {"user": updated}


@router.post("/change-password")
def change_password(
    payload: ChangePasswordRequest,
    user: dict = Depends(get_current_user),
) -> dict[str, str]:
    ok = store.change_user_password(user["id"], payload.currentPassword, payload.newPassword)
    if not ok:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Current password is incorrect")
    return {"status": "password_updated"}


@router.patch("/me/language")
def update_language(
    payload: LanguagePrefRequest,
    user: dict = Depends(get_current_user),
) -> dict:
    with store.lock:
        user["preferredLanguage"] = payload.preferredLanguage
        store.save()
    return {"user": user}


@router.post("/logout")
def logout(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
) -> dict[str, str]:
    if credentials and credentials.credentials:
        try:
            decoded = verify_token(credentials.credentials)
            store.revoke_token_jti(decoded.get("jti"))
        except TokenError:
            pass
    return {"status": "logged_out"}
