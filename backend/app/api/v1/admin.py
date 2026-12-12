from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field

from app.core.deps import get_current_user
from app.services.demo_store import store

router = APIRouter(prefix="/admin", tags=["admin"])


class RiskDecisionRequest(BaseModel):
    entityType: str
    entityId: str
    decision: str = Field(min_length=3, max_length=200)


def _require_admin(user: dict = Depends(get_current_user)) -> dict:
    if user.get("role") != "admin":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Admin access required",
        )
    return user


@router.get("/stats")
def get_stats(_: dict = Depends(_require_admin)) -> dict:
    with store.lock:
        total_revenue = sum(float(o["totalAmount"]) for o in store.orders)
        users_list = list(store.users.values())
        return {
            "totalUsers": len(users_list),
            "activeFarmers": sum(1 for u in users_list if u["role"] == "farmer" and u.get("isActive", True)),
            "activeBuyers": sum(1 for u in users_list if u["role"] == "consumer" and u.get("isActive", True)),
            "totalProducts": len(store.products),
            "totalOrders": len(store.orders),
            "totalDeliveries": len(store.deliveries),
            "totalAuctions": len(store.auctions),
            "totalGroups": len(store.group_listings),
            "totalReceipts": len(store.receipts),
            "openComplaints": sum(1 for c in store.complaints if c.get("status") in ("open", "under_review")),
            "activeNegotiations": sum(1 for o in store.offers if o["status"] == "pending"),
            "totalRevenue": total_revenue,
            "databaseMode": "postgresql" if store.pg_active else "local_fallback",
        }


@router.get("/risk-indicators")
def get_risk_indicators(_: dict = Depends(_require_admin)) -> dict:
    """Transparent heuristic fraud/risk signals for admin investigation (never auto-bans)."""
    signals: list[dict] = []
    with store.lock:
        # 1. Duplicate listings (same farmer + crop + price)
        seen_listings: dict[tuple[str, str, float], str] = {}
        for p in store.products:
            sig_key = (p["farmerId"], p["name"].lower(), float(p["price"]))
            if sig_key in seen_listings:
                signals.append(
                    {
                        "severity": "medium",
                        "type": "duplicate_listing",
                        "entityType": "product",
                        "entityId": p["id"],
                        "summary": f"Potential duplicate listing '{p['name']}' by {p['farmerName']} at ₹{p['price']}",
                    }
                )
            else:
                seen_listings[sig_key] = p["id"]

        # 2. Extreme price outlier vs mandi modal price
        for obs in store.mandi_observations[:10]:
            modal = float(obs["modalPrice"])
            if modal <= 0:
                continue
            for p in store.products:
                if obs["commodity"].lower() in p["name"].lower() and p.get("unit") == "quintal":
                    ratio = float(p["price"]) / modal
                    if ratio > 2.5 or ratio < 0.35:
                        signals.append(
                            {
                                "severity": "medium",
                                "type": "price_anomaly",
                                "entityType": "product",
                                "entityId": p["id"],
                                "summary": f"Listing '{p['name']}' priced ₹{p['price']}/qtl vs ₹{modal}/qtl reference",
                            }
                        )

        # 3. Repeated failed OTP attempts on deliveries
        for d in store.deliveries:
            if int(d.get("otpAttempts", 0)) >= 3 or int(d.get("pickupOtpAttempts", 0)) >= 3:
                signals.append(
                    {
                        "severity": "high",
                        "type": "repeated_otp_failures",
                        "entityType": "delivery",
                        "entityId": d["id"],
                        "summary": f"Repeated failed OTP attempts on delivery {d['id']}",
                    }
                )

        # 4. Multiple open complaints / cancellations
        cmp_counts: dict[str, int] = {}
        for c in store.complaints:
            cmp_counts[c["reporterId"]] = cmp_counts.get(c["reporterId"], 0) + 1
        for uid, cnt in cmp_counts.items():
            if cnt >= 3:
                signals.append(
                    {
                        "severity": "medium",
                        "type": "frequent_complaints",
                        "entityType": "user",
                        "entityId": uid,
                        "summary": f"Account {uid} involved in {cnt} dispute reports",
                    }
                )

    return {
        "count": len(signals),
        "disclaimer": "Advisory risk indicators only. Human administrator investigation is required before taking account action.",
        "data": signals,
    }


@router.post("/risk-indicators/decision")
def record_risk_decision(
    payload: RiskDecisionRequest,
    admin: dict = Depends(_require_admin),
) -> dict[str, str]:
    store.log_audit(
        admin["id"],
        "risk_review_decision",
        payload.entityType,
        payload.entityId,
        {"decision": payload.decision},
    )
    store.save()
    return {"status": "recorded"}


@router.get("/users")
def list_users(_: dict = Depends(_require_admin)) -> dict:
    with store.lock:
        return {"data": list(store.users.values())}


@router.patch("/users/{user_id}/toggle")
def toggle_user_status(user_id: str, admin: dict = Depends(_require_admin)) -> dict:
    with store.lock:
        user = store.users.get(user_id)
        if not user:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found")
        user["isActive"] = not user.get("isActive", True)
        store.log_audit(admin["id"], "user_status_toggled", "user", user_id, {"isActive": user["isActive"]})
        store.save()
        return user


@router.patch("/users/{user_id}/verify")
def toggle_user_verified(user_id: str, admin: dict = Depends(_require_admin)) -> dict:
    with store.lock:
        user = store.users.get(user_id)
        if not user:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found")
        user["isVerified"] = not user.get("isVerified", False)
        store.log_audit(admin["id"], "user_verification_toggled", "user", user_id, {"isVerified": user["isVerified"]})
        store.save()
        return user


@router.get("/audit-logs")
def get_audit_logs(_: dict = Depends(_require_admin)) -> dict:
    with store.lock:
        return {"data": list(store.audit_logs[:100])}
