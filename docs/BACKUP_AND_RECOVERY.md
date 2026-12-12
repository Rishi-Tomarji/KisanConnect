# KisanConnect — Backup, Recovery & Secret Rotation Guide

This guide defines the operational procedure for backing up and restoring KisanConnect PostgreSQL data, user uploads, Alembic migrations, and production secrets.

## 1. PostgreSQL Backup Procedure

Take automated daily logical backups using `pg_dump` in custom format (`-Fc`) so individual tables or full schemas can be restored reliably:

```bash
# Daily backup with UTC timestamp
pg_dump "$DATABASE_URL" -Fc --no-owner --no-acl -f "backups/kisanconnect_$(date -u +%Y%m%dT%H%M%SZ).dump"
```

### Retention Policy
- **Daily backups**: Keep the last **14 daily dumps**.
- **Weekly backups**: Keep **4 weekly snapshots** (every Sunday UTC).
- **Pre-migration snapshots**: Always take an explicit dump immediately before running `alembic upgrade head` in production.

## 2. Database Restoration Procedure

Verify backups periodically against a staging database before trusting them:

```bash
# Create clean target database
createdb kisanconnect_restore

# Restore custom-format dump
pg_restore --clean --if-exists --no-owner --no-acl -d kisanconnect_restore backups/kisanconnect_20261212T000000Z.dump

# Run Alembic verification
DATABASE_URL="postgresql+psycopg://.../kisanconnect_restore" alembic current
```

## 3. Alembic Migration Rollback Strategy

Inspect the current revision and roll back one step if a release causes regressions:

```bash
cd backend
alembic current
alembic history --verbose

# Roll back the latest migration
alembic downgrade -1
```

Before deploying any destructive migration:
1. Capture a `pg_dump` snapshot.
2. Keep migrations additive (new nullable columns / new tables) when rolling out zero-downtime releases.
3. Verify `/api/v1/health` reports `"database": "ok"` after migration.

## 4. Upload & Fallback State Storage Backup

- Uploaded crop photographs and delivery POD evidence should be stored on persistent object storage (or mounted persistent volume in containerized deployments).
- Exclude `backend/data/kisanconnect_state.json` from Git tracking (`.gitignore`), and snapshot the data directory alongside database backups if DemoStore fallback mode is active in staging.

## 5. Secret Rotation Checklist

Rotate secrets immediately if compromise is suspected or every 90 days:
1. `JWT_SECRET_KEY`: Generate >= 32 random bytes (`python -c "import secrets; print(secrets.token_urlsafe(48))"`). Rotating invalidates existing JWT sessions and forces clean re-login.
2. `RAZORPAY_KEY_SECRET` & `RAZORPAY_WEBHOOK_SECRET`: Rotate in Razorpay Dashboard -> Webhooks/API Keys, update environment variables, and verify HMAC signature checks via `/api/v1/payments/config`.
3. `DATA_GOV_API_KEY` & `AI_API_KEY`: Regenerate via provider consoles and update Render/hosting environment variables without committing `.env` files.
