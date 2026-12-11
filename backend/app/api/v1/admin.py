from fastapi import APIRouter, Depends, HTTPException, status

from app.core.deps import get_current_user
from app.services.demo_store import store

router = APIRouter(prefix="/admin", tags=["admin"])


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
        return {
            "totalUsers": len(store.users),
            "totalProducts": len(store.products),
            "totalOrders": len(store.orders),
            "totalDeliveries": len(store.deliveries),
            "totalAuctions": len(store.auctions),
            "totalGroups": len(store.group_listings),
            "totalReceipts": len(store.receipts),
            "activeNegotiations": sum(1 for o in store.offers if o["status"] == "pending"),
            "totalRevenue": total_revenue,
        }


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
