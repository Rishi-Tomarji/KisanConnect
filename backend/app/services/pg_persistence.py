from __future__ import annotations

import logging
from datetime import datetime, timezone
from typing import Any

from sqlalchemy import delete, select, text
from sqlalchemy.exc import SQLAlchemyError

from app.db.base import Base
from app.db.session import SessionLocal, engine
from app.models.production_store import AppAccount, MarketplaceDocument, RevokedToken

logger = logging.getLogger(__name__)

COLLECTION_KEYS = [
    "categories",
    "product_catalogue",
    "products",
    "mandi_observations",
    "price_alerts",
    "auctions",
    "bids",
    "buyer_requirements",
    "group_listings",
    "receipts",
    "orders",
    "conversations",
    "offers",
    "vehicles",
    "deliveries",
    "return_trips",
    "services",
    "service_bookings",
    "complaints",
    "payments",
    "support_tickets",
    "notifications",
    "audit_logs",
    "favorites",
    "saved_searches",
    "reviews",
]


def _ensure_pg_tables() -> bool:
    try:
        with engine.connect() as conn:
            conn.execute(text("SELECT 1"))
        Base.metadata.create_all(bind=engine)
        return True
    except SQLAlchemyError as exc:
        logger.debug("PostgreSQL persistence unavailable (%s)", exc.__class__.__name__)
        return False


def _account_to_user_dict(row: AppAccount) -> dict[str, Any]:
    extra = dict(row.extra_data or {})
    user: dict[str, Any] = {
        **extra,
        "id": row.id,
        "email": row.email,
        "name": row.name,
        "role": row.role,
        "phone": row.phone,
        "village": row.village,
        "district": row.district,
        "state": row.state,
        "preferredLanguage": row.preferred_language,
        "isDemo": row.is_demo,
        "isVerifiedReal": row.is_verified_real,
        "isVerified": row.is_verified,
        "isActive": row.is_active,
        "createdAt": row.created_at.isoformat() if row.created_at else datetime.now(timezone.utc).isoformat(),
    }
    return user


def load_store_from_postgres() -> dict[str, Any] | None:
    if not _ensure_pg_tables():
        return None
    try:
        with SessionLocal() as session:
            accounts = session.execute(select(AppAccount)).scalars().all()
            revoked = session.execute(select(RevokedToken)).scalars().all()
            docs = session.execute(select(MarketplaceDocument)).scalars().all()

            users: dict[str, dict[str, Any]] = {}
            passwords: dict[str, str] = {}
            for acc in accounts:
                users[acc.id] = _account_to_user_dict(acc)
                passwords[acc.email.lower()] = acc.password_hash

            result: dict[str, Any] = {
                "users": users,
                "passwords": passwords,
                "revoked_jtis": [r.jti for r in revoked],
                "messages": {},
                "weather_cache": {},
            }
            for key in COLLECTION_KEYS:
                result[key] = []

            for doc in docs:
                if doc.collection == "messages":
                    result["messages"][doc.doc_id] = doc.payload.get("items", [])
                elif doc.collection == "weather_cache":
                    result["weather_cache"][doc.doc_id] = doc.payload
                elif doc.collection in result:
                    result[doc.collection].append(doc.payload)

            return result
    except SQLAlchemyError as exc:
        logger.warning("Failed loading state from PostgreSQL (%s)", exc.__class__.__name__)
        return None


def persist_store_to_postgres(state: dict[str, Any]) -> bool:
    try:
        with SessionLocal() as session:
            users: dict[str, dict[str, Any]] = state.get("users", {})
            passwords: dict[str, str] = state.get("passwords", {})

            existing_acc = {
                row.id: row for row in session.execute(select(AppAccount)).scalars().all()
            }
            for uid, u in users.items():
                email = str(u["email"]).lower()
                pw_hash = passwords.get(email) or passwords.get(u["email"], "")
                core_keys = {
                    "id",
                    "email",
                    "name",
                    "role",
                    "phone",
                    "village",
                    "district",
                    "state",
                    "preferredLanguage",
                    "isDemo",
                    "isVerifiedReal",
                    "isVerified",
                    "isActive",
                    "createdAt",
                }
                extra = {k: v for k, v in u.items() if k not in core_keys}
                row = existing_acc.get(uid)
                if row is None:
                    row = AppAccount(
                        id=uid,
                        email=u["email"],
                        password_hash=pw_hash,
                        name=u["name"],
                        role=u["role"],
                        phone=u.get("phone"),
                        village=u.get("village"),
                        district=u.get("district"),
                        state=u.get("state"),
                        preferred_language=u.get("preferredLanguage", "hi"),
                        is_demo=bool(u.get("isDemo", False)),
                        is_verified_real=bool(u.get("isVerifiedReal", False)),
                        is_verified=bool(u.get("isVerified", True)),
                        is_active=bool(u.get("isActive", True)),
                        extra_data=extra,
                    )
                    session.add(row)
                else:
                    row.email = u["email"]
                    if pw_hash:
                        row.password_hash = pw_hash
                    row.name = u["name"]
                    row.role = u["role"]
                    row.phone = u.get("phone")
                    row.village = u.get("village")
                    row.district = u.get("district")
                    row.state = u.get("state")
                    row.preferred_language = u.get("preferredLanguage", "hi")
                    row.is_demo = bool(u.get("isDemo", False))
                    row.is_verified_real = bool(u.get("isVerifiedReal", False))
                    row.is_verified = bool(u.get("isVerified", True))
                    row.is_active = bool(u.get("isActive", True))
                    row.extra_data = extra

            stale_user_ids = [uid for uid in existing_acc if uid not in users]
            if stale_user_ids:
                session.execute(delete(AppAccount).where(AppAccount.id.in_(stale_user_ids)))

            # Sync revoked tokens
            existing_jtis = {
                row.jti for row in session.execute(select(RevokedToken)).scalars().all()
            }
            for jti in state.get("revoked_jtis", []):
                if jti not in existing_jtis:
                    session.add(RevokedToken(jti=jti))

            # Sync marketplace document collections
            desired_docs: dict[tuple[str, str], dict[str, Any]] = {}
            for key in COLLECTION_KEYS:
                for idx, item in enumerate(state.get(key, [])):
                    if isinstance(item, dict):
                        doc_id = str(item.get("id") or f"idx-{idx}")
                        desired_docs[(key, doc_id)] = item
            for cid, msgs in state.get("messages", {}).items():
                desired_docs[("messages", str(cid))] = {"items": msgs}
            for wk, wv in state.get("weather_cache", {}).items():
                if isinstance(wv, dict):
                    desired_docs[("weather_cache", str(wk))] = wv

            existing_docs = {
                (d.collection, d.doc_id): d
                for d in session.execute(select(MarketplaceDocument)).scalars().all()
            }
            for key_pair, payload in desired_docs.items():
                doc = existing_docs.get(key_pair)
                if doc is None:
                    session.add(
                        MarketplaceDocument(
                            collection=key_pair[0],
                            doc_id=key_pair[1],
                            payload=payload,
                        )
                    )
                else:
                    doc.payload = payload

            for key_pair, doc in existing_docs.items():
                if key_pair not in desired_docs:
                    session.delete(doc)

            session.commit()
            return True
    except SQLAlchemyError as exc:
        logger.warning("Failed persisting state to PostgreSQL (%s)", exc.__class__.__name__)
        return False


def persist_revoked_jti_to_postgres(jti: str) -> None:
    try:
        with SessionLocal() as session:
            existing = session.get(RevokedToken, jti)
            if existing is None:
                session.add(RevokedToken(jti=jti))
                session.commit()
    except SQLAlchemyError:
        pass
