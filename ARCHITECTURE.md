# Architecture

## Monorepo boundaries

- `frontend/` contains the browser-facing Next.js application. It calls the
  backend through `NEXT_PUBLIC_API_BASE_URL`; it does not connect directly to
  PostgreSQL.
- `backend/` contains the FastAPI application, API routes, persistence layer,
  schemas, and database migrations. SQLAlchemy owns database access and
  Alembic owns schema evolution.
- `docs/` contains project and product documentation.
- `scripts/` is reserved for repeatable local development and maintenance
  commands.

## Runtime shape

```text
Browser
  |
  | HTTP / WebSocket
  v
Next.js frontend (:3000) ---> FastAPI backend (:8000/api/v1)
                                      |
                                      | SQLAlchemy / psycopg
                                      v
                              PostgreSQL (:5432)
```

WebSocket endpoints belong in the backend API layer and should share the
backend's authentication and validation conventions. PostGIS is a future
database extension; geospatial packages and migrations should be introduced
when product requirements need them.

## Configuration and security

- Runtime configuration is supplied through environment variables. Committed
  `.env.example` files contain placeholders only.
- Local secrets belong in ignored `.env` files; production secrets belong in
  the deployment platform's secret manager.
- The frontend exposes only intentionally public `NEXT_PUBLIC_*` settings.
- The root Docker Compose file runs PostgreSQL for local development.
- The backend reads `DATABASE_URL`, CORS origins, and API configuration from
  `backend/.env` or the process environment. Only PostgreSQL URLs using the
  Psycopg 3 driver are accepted.
- `GET /api/v1/health` executes `SELECT 1` against PostgreSQL and reports
  `503` when the database is unavailable. Swagger UI is served at `/docs`.
- Request validation and application errors use a centralized JSON error
  envelope; internal exception details are logged, not returned to clients.

## Backend modules

```text
backend/
  app/
    api/v1/       Versioned HTTP routes
    core/         Environment settings, logging, and exception handling
    db/           SQLAlchemy metadata, engine, and sessions
    models/       User, profile, crop category, and crop listing entities
    schemas/      Pydantic request and response contracts
    repositories/ Persistence query layer (reserved)
    services/     Business logic (reserved)
    utils/        Shared utilities (reserved)
  alembic/        Database migrations
  tests/          API and schema tests
```

## Dependency baseline

The frontend manifest uses Next.js 16, React 19, TypeScript 5.9, and Tailwind
CSS 4. The backend manifest pins compatible FastAPI, Uvicorn, SQLAlchemy 2,
Pydantic Settings, Psycopg 3, and Alembic releases. PostGIS-specific packages
are intentionally deferred.
