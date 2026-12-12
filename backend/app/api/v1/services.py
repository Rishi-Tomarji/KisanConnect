from __future__ import annotations

from typing import Literal
from uuid import uuid4

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field

from app.core.deps import get_current_user
from app.services.demo_store import _now_iso, store

router = APIRouter(prefix="/services", tags=["services"])


class ServiceCreateRequest(BaseModel):
    category: Literal["cold_storage", "warehouse", "equipment", "harvesting", "loading", "packaging"] = "warehouse"
    title: str = Field(min_length=3, max_length=160)
    titleHi: str = Field(default="", max_length=160)
    location: str = Field(min_length=2, max_length=200)
    capacity: str = Field(min_length=2, max_length=120)
    price: float = Field(gt=0)
    unit: str = Field(default="day", max_length=40)


class ServiceBookRequest(BaseModel):
    bookingDate: str = Field(min_length=4)
    durationUnits: int = Field(default=1, ge=1, le=365)
    notes: str = Field(default="", max_length=300)


class SupportTicketCreateRequest(BaseModel):
    category: str = Field(default="marketplace", max_length=60)
    subject: str = Field(min_length=4, max_length=160)
    message: str = Field(min_length=6, max_length=1000)


class SupportTicketReplyRequest(BaseModel):
    reply: str = Field(min_length=2, max_length=800)
    status: Literal["open", "in_progress", "resolved"] | None = None


@router.get("")
def list_agri_services(category: str | None = None, search: str | None = None) -> dict:
    with store.lock:
        items = list(store.services)
    if category:
        items = [s for s in items if s["category"] == category]
    if search:
        q = search.strip().lower()
        items = [
            s
            for s in items
            if q in s["title"].lower()
            or q in s.get("titleHi", "").lower()
            or q in s["location"].lower()
        ]
    return {"data": items}


@router.post("", status_code=status.HTTP_201_CREATED)
def create_service(payload: ServiceCreateRequest, user: dict = Depends(get_current_user)) -> dict:
    srv = {
        "id": f"srv-{uuid4().hex[:6]}",
        "providerId": user["id"],
        "providerName": user["name"],
        **payload.model_dump(),
        "titleHi": payload.titleHi or payload.title,
        "rating": 5.0,
        "isAvailable": True,
        "isDemo": bool(user.get("isDemo", False)),
        "createdAt": _now_iso(),
    }
    with store.lock:
        store.services.insert(0, srv)
        store.log_audit(user["id"], "service_listed", "service", srv["id"], {"category": payload.category})
        store.save()
    return srv


@router.get("/bookings")
def list_service_bookings(user: dict = Depends(get_current_user)) -> dict:
    with store.lock:
        if user.get("role") == "admin":
            items = list(store.service_bookings)
        else:
            items = [
                b
                for b in store.service_bookings
                if b["userId"] == user["id"] or b["providerId"] == user["id"]
            ]
    return {"data": items}


@router.post("/{service_id}/book", status_code=status.HTTP_201_CREATED)
def book_service(
    service_id: str,
    payload: ServiceBookRequest,
    user: dict = Depends(get_current_user),
) -> dict:
    with store.lock:
        srv = next((s for s in store.services if s["id"] == service_id), None)
        if not srv:
            raise HTTPException(status_code=404, detail="Service not found")
        total = round(float(srv["price"]) * payload.durationUnits, 2)
        booking = {
            "id": f"sbk-{uuid4().hex[:6]}",
            "serviceId": srv["id"],
            "serviceTitle": srv["title"],
            "providerId": srv["providerId"],
            "providerName": srv["providerName"],
            "userId": user["id"],
            "userName": user["name"],
            "bookingDate": payload.bookingDate,
            "durationUnits": payload.durationUnits,
            "totalAmount": total,
            "notes": payload.notes,
            "status": "confirmed",
            "createdAt": _now_iso(),
        }
        store.service_bookings.insert(0, booking)
        store.log_audit(user["id"], "service_booked", "service", service_id, {"bookingId": booking["id"]})
        store.save()
        return booking


@router.patch("/bookings/{booking_id}/cancel")
def cancel_service_booking(booking_id: str, user: dict = Depends(get_current_user)) -> dict:
    with store.lock:
        bk = next((b for b in store.service_bookings if b["id"] == booking_id), None)
        if not bk:
            raise HTTPException(status_code=404, detail="Booking not found")
        if bk["userId"] != user["id"] and bk["providerId"] != user["id"] and user.get("role") != "admin":
            raise HTTPException(status_code=403, detail="Not authorized to cancel this booking")
        bk["status"] = "cancelled"
        store.save()
        return bk


@router.get("/support/faqs")
def list_faqs() -> dict:
    return {
        "data": [
            {
                "id": "faq-1",
                "category": "Pricing",
                "qEn": "How does KisanConnect decide selling prices?",
                "qHi": "किसान कनेक्ट में बिक्री मूल्य कैसे तय होता है?",
                "aEn": "Farmers always set their own asking price. Mandi reference prices and suggested ranges are advisory only.",
                "aHi": "किसान अपना बिक्री मूल्य स्वयं तय करते हैं। मंडी संदर्भ भाव केवल मार्गदर्शन के लिए दिखाए जाते हैं।",
            },
            {
                "id": "faq-2",
                "category": "Transport",
                "qEn": "How do Pickup and Delivery OTPs protect my crop?",
                "qHi": "पिकअप और डिलीवरी OTP मेरी फसल को कैसे सुरक्षित रखते हैं?",
                "aEn": "Share Pickup OTP when loading starts and Delivery OTP only when the buyer confirms safe receipt.",
                "aHi": "माल लोड करते समय पिकअप OTP और सुरक्षित अनलोडिंग के बाद ही डिलीवरी OTP साझा करें।",
            },
            {
                "id": "faq-3",
                "category": "Receipts",
                "qEn": "Can a digital receipt be tampered with after weighing?",
                "qHi": "क्या तौल के बाद डिजिटल रसीद में छेड़छाड़ की जा सकती है?",
                "aEn": "No. Confirmed receipts are locked; corrections add an immutable adjustment audit entry visible to both parties.",
                "aHi": "नहीं। पक्की रसीद लॉक रहती है और कोई भी सुधार दोनों पक्षों के लिए ऑडिट रिकॉर्ड के रूप में जुड़ता है।",
            },
        ]
    }


@router.get("/support/tickets")
def list_support_tickets(user: dict = Depends(get_current_user)) -> dict:
    with store.lock:
        if user.get("role") == "admin":
            items = list(store.support_tickets)
        else:
            items = [t for t in store.support_tickets if t["userId"] == user["id"]]
    return {"data": items}


@router.post("/support/tickets", status_code=status.HTTP_201_CREATED)
def create_support_ticket(
    payload: SupportTicketCreateRequest,
    user: dict = Depends(get_current_user),
) -> dict:
    now = _now_iso()
    ticket = {
        "id": f"tkt-{uuid4().hex[:6]}",
        "userId": user["id"],
        "userName": user["name"],
        "category": payload.category,
        "subject": payload.subject,
        "status": "open",
        "messages": [{"sender": user["name"], "text": payload.message, "createdAt": now}],
        "createdAt": now,
    }
    with store.lock:
        store.support_tickets.insert(0, ticket)
        store.log_audit(user["id"], "support_ticket_created", "ticket", ticket["id"], {})
        store.save()
    return ticket


@router.post("/support/tickets/{ticket_id}/reply")
def reply_support_ticket(
    ticket_id: str,
    payload: SupportTicketReplyRequest,
    user: dict = Depends(get_current_user),
) -> dict:
    with store.lock:
        ticket = next((t for t in store.support_tickets if t["id"] == ticket_id), None)
        if not ticket:
            raise HTTPException(status_code=404, detail="Ticket not found")
        if ticket["userId"] != user["id"] and user.get("role") != "admin":
            raise HTTPException(status_code=403, detail="Not authorized to reply to this ticket")
        ticket["messages"].append({"sender": user["name"], "text": payload.reply, "createdAt": _now_iso()})
        if payload.status and user.get("role") == "admin":
            ticket["status"] = payload.status
        store.save()
        return ticket
