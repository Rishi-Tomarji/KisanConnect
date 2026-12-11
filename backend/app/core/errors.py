import logging
from collections.abc import Mapping
from typing import Any

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException as StarletteHTTPException
from sqlalchemy.exc import SQLAlchemyError

logger = logging.getLogger(__name__)


class DatabaseUnavailable(Exception):
    """Raised when a required database connection cannot be established."""


def _error_response(
    status_code: int,
    code: str,
    message: str,
    details: list[Mapping[str, Any]] | None = None,
    headers: Mapping[str, str] | None = None,
) -> JSONResponse:
    error: dict[str, Any] = {"code": code, "message": message}
    if details is not None:
        error["details"] = details
    return JSONResponse(
        status_code=status_code,
        content={"error": error},
        headers=headers,
    )


def register_exception_handlers(app: FastAPI) -> None:
    @app.exception_handler(RequestValidationError)
    async def validation_error_handler(
        _: Request, exc: RequestValidationError
    ) -> JSONResponse:
        details = [
            {
                "location": list(error["loc"]),
                "message": error["msg"],
                "type": error["type"],
            }
            for error in exc.errors()
        ]
        return _error_response(
            422, "validation_error", "Request validation failed", details
        )

    @app.exception_handler(StarletteHTTPException)
    async def http_error_handler(
        _: Request, exc: StarletteHTTPException
    ) -> JSONResponse:
        message = exc.detail if isinstance(exc.detail, str) else "Request failed"
        return _error_response(
            exc.status_code,
            "http_error",
            message,
            headers=exc.headers,
        )

    @app.exception_handler(DatabaseUnavailable)
    async def database_unavailable_handler(
        _: Request, exc: DatabaseUnavailable
    ) -> JSONResponse:
        logger.error("Database health check failed: %s", exc)
        return _error_response(
            503, "database_unavailable", "PostgreSQL is unavailable"
        )

    @app.exception_handler(SQLAlchemyError)
    async def database_error_handler(
        _: Request, exc: SQLAlchemyError
    ) -> JSONResponse:
        logger.error(
            "Database operation failed",
            exc_info=(type(exc), exc, exc.__traceback__),
        )
        return _error_response(
            500, "database_error", "A database operation failed"
        )

    @app.exception_handler(Exception)
    async def unhandled_error_handler(
        _: Request, exc: Exception
    ) -> JSONResponse:
        logger.error(
            "Unhandled request error",
            exc_info=(type(exc), exc, exc.__traceback__),
        )
        return _error_response(500, "internal_error", "An unexpected error occurred")
