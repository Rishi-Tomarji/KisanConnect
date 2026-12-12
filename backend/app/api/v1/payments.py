from __future__ import annotations

import hashlib
import hmac
from typing import Any
from uuid import uuid4

import httpx
from fastapi import APIRouter, Depends, Header, HTTPException, Request, status
from pydantic import BaseModel, Field

from app.core.config import get_settings
from app.core.deps import get_current_user
from app.services.demo_store import _now_iso, store

router = APIRouter(prefix="/payments", tags=["payments"])


class PaymentOrderRequest(BaseModel):
    orderId: str = Field(min_length=2)


class PaymentVerifyRequest(BaseModel):
    orderId: str = Field(min_length=2)
    razorpayOrderId: str = Field(min_length=4)
    razorpayPaymentId: str = Field(min_length=4)
    razorpaySignature: str = Field(min_length=8)


class RefundRequest(BaseModel):
    reason: str = Field(min_length=4, max_length=300)


@router.get("/config")
def payment_gateway_status() -> dict[str, Any]:
    settings = get_settings()
    configured = bool(settings.razorpay_key_id.strip() and settings.razorpay_key_secret.strip())
    return {
        "gateway": "Razorpay",
        "gatewayConfigured": configured,
        "webhookConfigured": bool(settings.razorpay_webhook_secret.strip()),
        "message": (
            "Razorpay live signature verification enabled."
            if configured
            else "Live payment credentials (RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET) are unconfigured; online orders remain awaiting_verification."
        ),
    }


@router.post("/create-order")
async def create_gateway_order(
    payload: PaymentOrderRequest,
    user: dict = Depends(get_current_user),
) -> dict[str, Any]:
    with store.lock:
        order = next((o for o in store.orders if o["id"] == payload.orderId), None)
        if not order:
            raise HTTPException(status_code=404, detail="Order not found")
        if order["buyerId"] != user["id"] and user.get("role") != "admin":
            raise HTTPException(status_code=403, detail="Only the buyer can initiate payment")
        amount_paise = int(round(float(order["totalAmount"]) * 100))

    settings = get_settings()
    if not (settings.razorpay_key_id.strip() and settings.razorpay_key_secret.strip()):
        return {
            "gatewayConfigured": False,
            "orderId": order["id"],
            "amountPaise": amount_paise,
            "paymentStatus": order.get("paymentStatus", "awaiting_verification"),
            "message": "Live payment gateway keys not configured; backend will never trust frontend payment success alone.",
        }

    try:
        async with httpx.AsyncClient(timeout=10.0) as client:
            resp = await client.post(
                "https://api.razorpay.com/v1/orders",
                auth=(settings.razorpay_key_id.strip(), settings.razorpay_key_secret.strip()),
                json={
                    "amount": amount_paise,
                    "currency": "INR",
                    "receipt": order["orderNumber"],
                },
            )
            resp.raise_for_status()
            rzp_order = resp.json()
    except Exception as exc:
        raise HTTPException(status_code=502, detail="Unable to create Razorpay order") from exc

    with store.lock:
        order["gatewayOrderId"] = rzp_order.get("id")
        store.payments.insert(
            0,
            {
                "id": f"pay-{uuid4().hex[:8]}",
                "orderId": order["id"],
                "gatewayOrderId": rzp_order.get("id"),
                "amountInr": order["totalAmount"],
                "status": "created",
                "createdAt": _now_iso(),
            },
        )
        store.save()
    return {
        "gatewayConfigured": True,
        "keyId": settings.razorpay_key_id,
        "gatewayOrderId": rzp_order.get("id"),
        "amountPaise": amount_paise,
        "currency": "INR",
    }


@router.post("/verify-signature")
def verify_payment_signature(
    payload: PaymentVerifyRequest,
    user: dict = Depends(get_current_user),
) -> dict[str, Any]:
    settings = get_settings()
    secret = settings.razorpay_key_secret.strip()
    if not secret:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Payment verification unavailable: RAZORPAY_KEY_SECRET not configured",
        )

    message = f"{payload.razorpayOrderId}|{payload.razorpayPaymentId}".encode("utf-8")
    expected = hmac.new(secret.encode("utf-8"), message, hashlib.sha256).hexdigest()
    if not hmac.compare_digest(expected, payload.razorpaySignature.strip()):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid payment signature")

    with store.lock:
        order = next((o for o in store.orders if o["id"] == payload.orderId), None)
        if not order:
            raise HTTPException(status_code=404, detail="Order not found")
        if order["buyerId"] != user["id"] and user.get("role") != "admin":
            raise HTTPException(status_code=403, detail="Not authorized for this order")
        order["paymentStatus"] = "paid"
        order["updatedAt"] = _now_iso()
        if order.get("receiptId"):
            rcpt = next((r for r in store.receipts if r["id"] == order["receiptId"]), None)
            if rcpt:
                rcpt["paymentStatus"] = "paid"
        store.payments.insert(
            0,
            {
                "id": payload.razorpayPaymentId,
                "orderId": order["id"],
                "gatewayOrderId": payload.razorpayOrderId,
                "status": "captured_verified",
                "verifiedAt": _now_iso(),
            },
        )
        store.log_audit(user["id"], "payment_signature_verified", "order", order["id"], {"paymentId": payload.razorpayPaymentId})
        store.save()
        return {"status": "verified", "orderId": order["id"], "paymentStatus": "paid"}


@router.post("/webhook/razorpay")
async def razorpay_webhook(
    request: Request,
    x_razorpay_signature: str | None = Header(default=None),
    x_razorpay_event_id: str | None = Header(default=None),
) -> dict[str, str]:
    settings = get_settings()
    webhook_secret = settings.razorpay_webhook_secret.strip()
    if not webhook_secret:
        raise HTTPException(status_code=503, detail="RAZORPAY_WEBHOOK_SECRET not configured")
    if not x_razorpay_signature:
        raise HTTPException(status_code=400, detail="Missing X-Razorpay-Signature")

    raw_body = await request.body()
    expected = hmac.new(webhook_secret.encode("utf-8"), raw_body, hashlib.sha256).hexdigest()
    if not hmac.compare_digest(expected, x_razorpay_signature.strip()):
        raise HTTPException(status_code=400, detail="Invalid webhook signature")

    body = await request.json()
    event_id = x_razorpay_event_id or str(body.get("event_id") or "")
    event_name = str(body.get("event") or "")
    entity = (((body.get("payload") or {}).get("payment") or {}).get("entity")) or {}
    gw_order_id = entity.get("order_id")

    with store.lock:
        if event_id and any(p.get("webhookEventId") == event_id for p in store.payments):
            return {"status": "duplicate_ignored"}

        order = next((o for o in store.orders if gw_order_id and o.get("gatewayOrderId") == gw_order_id), None)
        if order:
            if event_name == "payment.captured":
                order["paymentStatus"] = "paid"
            elif event_name == "payment.failed":
                order["paymentStatus"] = "failed"
            elif event_name == "refund.processed":
                order["paymentStatus"] = "refunded"
            order["updatedAt"] = _now_iso()

        store.payments.insert(
            0,
            {
                "id": f"wh-{uuid4().hex[:8]}",
                "webhookEventId": event_id,
                "event": event_name,
                "gatewayOrderId": gw_order_id,
                "status": event_name,
                "createdAt": _now_iso(),
            },
        )
        store.save()
    return {"status": "processed"}


@router.post("/{order_id}/refund")
def initiate_refund(
    order_id: str,
    payload: RefundRequest,
    user: dict = Depends(get_current_user),
) -> dict:
    with store.lock:
        order = next((o for o in store.orders if o["id"] == order_id), None)
        if not order:
            raise HTTPException(status_code=404, detail="Order not found")
        if user.get("role") != "admin" and order["farmerId"] != user["id"]:
            raise HTTPException(status_code=403, detail="Only admin or selling farmer can initiate refund")
        order["paymentStatus"] = "refund_requested"
        order["refundReason"] = payload.reason
        order["updatedAt"] = _now_iso()
        store.log_audit(user["id"], "refund_initiated", "order", order_id, {"reason": payload.reason})
        store.save()
        return order
