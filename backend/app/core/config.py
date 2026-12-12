from functools import lru_cache
from pathlib import Path

from pydantic import field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

BACKEND_ROOT = Path(__file__).resolve().parents[2]


class Settings(BaseSettings):
    app_name: str = "KisanConnect API"
    app_env: str = "development"
    api_v1_prefix: str = "/api/v1"
    database_url: str = "postgresql+psycopg://postgres:postgres@localhost:5432/kisanconnect"
    cors_origins: str = "http://localhost:3000,http://127.0.0.1:3000,https://rishi-tomarji.github.io"
    cors_origin_regex: str = ""
    allow_demo_login: bool | None = None
    jwt_secret_key: str = "kisanconnect-dev-secret-key-change-in-production-32chars"
    jwt_algorithm: str = "HS256"
    jwt_access_token_expire_minutes: int = 1440
    jwt_refresh_token_expire_days: int = 30
    data_gov_api_key: str = ""
    data_gov_mandi_resource_id: str = "9ef84268-d588-465a-a308-a864a43d0070"
    open_meteo_base_url: str = "https://api.open-meteo.com/v1/forecast"
    razorpay_key_id: str = ""
    razorpay_key_secret: str = ""
    razorpay_webhook_secret: str = ""
    ai_api_key: str = ""
    ai_api_base_url: str = "https://api.openai.com/v1"
    ai_model: str = "gpt-4o-mini"
    state_file_path: str = str(BACKEND_ROOT / "data" / "kisanconnect_state.json")
    rate_limit_per_minute: int = 180
    auth_rate_limit_per_minute: int = 20

    @property
    def demo_login_enabled(self) -> bool:
        if self.allow_demo_login is not None:
            return self.allow_demo_login
        return self.app_env != "production"

    model_config = SettingsConfigDict(
        env_file=BACKEND_ROOT / ".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    @field_validator("database_url", mode="before")
    @classmethod
    def require_postgresql(cls, value: str) -> str:
        if not isinstance(value, str) or not value.strip():
            raise ValueError("DATABASE_URL must be a PostgreSQL connection URL")

        url = value.strip()
        if url.startswith("postgres://"):
            return url.replace("postgres://", "postgresql+psycopg://", 1)
        if url.startswith("postgresql://"):
            return url.replace("postgresql://", "postgresql+psycopg://", 1)
        if not url.startswith("postgresql+psycopg://"):
            raise ValueError(
                "DATABASE_URL must use PostgreSQL with the psycopg driver"
            )
        return url

    @property
    def cors_origins_list(self) -> list[str]:
        return [origin.strip() for origin in self.cors_origins.split(",") if origin.strip()]


@lru_cache
def get_settings() -> Settings:
    return Settings()
