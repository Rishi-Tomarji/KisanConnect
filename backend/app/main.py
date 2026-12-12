import logging
import time
from collections import defaultdict, deque
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.api.v1.router import api_router
from app.core.config import get_settings
from app.core.errors import register_exception_handlers
from app.core.logging import configure_logging
from app.db.init_db import init_db

configure_logging()
logger = logging.getLogger(__name__)
settings = get_settings()

_rate_buckets: dict[str, deque[float]] = defaultdict(deque)
_auth_rate_buckets: dict[str, deque[float]] = defaultdict(deque)
_DEFAULT_DEV_JWT_SECRET = "kisanconnect-dev-secret-key-change-in-production-32chars"
_MAX_BODY_BYTES = 6 * 1024 * 1024


def _client_ip(request: Request) -> str:
    forwarded = request.headers.get("x-forwarded-for", "")
    if forwarded:
        first = forwarded.split(",", 1)[0].strip()
        if first:
            return first[:64]
    return request.client.host if request.client else "unknown"


def _prune_and_check_bucket(buckets: dict[str, deque[float]], key: str, limit: int, now: float) -> bool:
    bucket = buckets[key]
    while bucket and now - bucket[0] > 60.0:
        bucket.popleft()
    if len(bucket) >= limit:
        return True
    bucket.append(now)
    if len(buckets) > 2000:
        stale = [k for k, q in buckets.items() if not q or now - q[-1] > 60.0]
        for k in stale[:500]:
            buckets.pop(k, None)
    return False


@asynccontextmanager
async def lifespan(_: FastAPI):
    if settings.app_env == "production" and (
        settings.jwt_secret_key == _DEFAULT_DEV_JWT_SECRET or len(settings.jwt_secret_key) < 32
    ):
        raise RuntimeError(
            "Refusing to start in production with weak or default JWT_SECRET_KEY"
        )
    logger.info("Starting %s in %s mode", settings.app_name, settings.app_env)
    init_db()
    yield
    logger.info("Shutting down %s", settings.app_name)


app = FastAPI(
    title=settings.app_name,
    description="KisanConnect API for connecting farmers, buyers, and transport providers.",
    version="2.0.0",
    docs_url="/docs",
    redoc_url="/redoc",
    openapi_url="/openapi.json",
    lifespan=lifespan,
)


@app.middleware("http")
async def security_and_rate_limit_middleware(request: Request, call_next):
    content_length = request.headers.get("content-length")
    if content_length:
        try:
            if int(content_length) > _MAX_BODY_BYTES:
                return JSONResponse(
                    status_code=413,
                    content={"error": {"code": "payload_too_large", "message": "Request payload exceeds limit."}},
                )
        except ValueError:
            pass

    if request.url.path not in ("/health", f"{settings.api_v1_prefix}/health"):
        client_ip = _client_ip(request)
        now = time.monotonic()
        auth_paths = (
            f"{settings.api_v1_prefix}/auth/login",
            f"{settings.api_v1_prefix}/auth/register",
            f"{settings.api_v1_prefix}/auth/refresh",
        )
        if request.url.path in auth_paths and _prune_and_check_bucket(
            _auth_rate_buckets, client_ip, settings.auth_rate_limit_per_minute, now
        ):
            return JSONResponse(
                status_code=429,
                content={"error": {"code": "rate_limited", "message": "Too many authentication attempts, slow down."}},
            )
        if _prune_and_check_bucket(_rate_buckets, client_ip, settings.rate_limit_per_minute, now):
            return JSONResponse(
                status_code=429,
                content={"error": {"code": "rate_limited", "message": "Too many requests, slow down."}},
            )

    response = await call_next(request)
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["X-Frame-Options"] = "DENY"
    response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
    response.headers["Permissions-Policy"] = "geolocation=(), microphone=(), camera=(self)"
    if request.url.path.startswith(f"{settings.api_v1_prefix}/auth"):
        response.headers["Cache-Control"] = "no-store"
    return response


app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins_list,
    allow_origin_regex=settings.cors_origin_regex or None,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type"],
)

register_exception_handlers(app)
app.include_router(api_router, prefix=settings.api_v1_prefix)


@app.get("/")
def root() -> dict[str, str]:
    return {"message": "KisanConnect API is running", "docs": "/docs"}


@app.get("/health")
def health_check() -> dict[str, str]:
    return {"status": "ok"}


if __name__ == "__main__":
    import uvicorn

    uvicorn.run(
        "app.main:app",
        host="0.0.0.0",
        port=8000,
        reload=settings.app_env == "development",
    )
