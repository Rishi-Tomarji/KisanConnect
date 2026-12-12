from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field

from app.core.deps import get_current_user
from app.services.demo_store import _now_iso, store

router = APIRouter(prefix="/orders", tags=["orders"])


class OrderItemInput(BaseModel):
    productId: str
    quantity: float = Field(gt=0)


class OrderCreateRequest(BaseModel):
    items: list[OrderItemInput]
    deliveryAddress: str = Field(min_length=5)
    paymentMethod: str = "razorpay_upi"


class OrderStatusRequest(BaseModel):
    status: Literal[
        "pending",
        "confirmed",
        "packed",
        "shipped",
        "out_for_delivery",
        "in_transit",
        "delivered",
        "cancelled",
    ]


@router.get("")
def list_orders(user: dict = Depends(get_current_user)) -> dict:
    with store.lock:
        if user["role"] == "admin":
            items = list(store.orders)
        elif user["role"] == "farmer":
            items = [o for o in store.orders if o["farmerId"] == user["id"]]
        else:
            items = [o for o in store.orders if o["buyerId"] == user["id"]]
    return {"data": items}


@router.post("", status_code=status.HTTP_201_CREATED)
def create_order(
    payload: OrderCreateRequest,
    user: dict = Depends(get_current_user),
) -> dict:
    try:
        return store.create_order(user, payload.model_dump())
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc


@router.patch("/{order_id}/status")
def update_order_status(
    order_id: str,
    payload: OrderStatusRequest,
    user: dict = Depends(get_current_user),
) -> dict:
    with store.lock:
        order = next((o for o in store.orders if o["id"] == order_id), None)
        if not order:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Order not found")
        is_admin = user.get("role") == "admin"
        is_farmer = order["farmerId"] == user["id"]
        is_buyer_cancelling = (
            order["buyerId"] == user["id"]
            and payload.status == "cancelled"
            and order["status"] in ("pending", "confirmed")
        )
        if not (is_admin or is_farmer or is_buyer_cancelling):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Not authorized to update this order status",
            )
        order["status"] = payload.status
        order["updatedAt"] = _now_iso()
        store.log_audit(user["id"], "order_status_updated", "order", order_id, {"status": payload.status})
        store.save()
        return order
