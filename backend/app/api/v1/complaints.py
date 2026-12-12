from __future__ import annotations

from typing import Literal
from uuid import uuid4

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field

from app.core.deps import get_current_user
from app.services.demo_store import _now_iso, store

router = APIRouter(prefix="/complaints", tags=["complaints"])


class ComplaintCreateRequest(BaseModel):
    category: Literal[
        "quality_mismatch",
        "short_weighing",
        "payment_dispute",
        "delivery_delay",
        "fraud_report",
        "other",
    ] = "quality_mismatch"
    orderId: str | None = None
    subject: str = Field(min_length=4, max_length=160)
    description: str = Field(min_length=8, max_length=1200)
    evidencePhoto: str | None = Field(default=None, max_length=2_500_000)


class ComplaintReviewRequest(BaseModel):
    status: Literal["under_review", "resolved", "rejected", "refund_initiated"]
    resolutionNotes: str = Field(min_length=4, max_length=600)


class ComplaintAppealRequest(BaseModel):
    appealNote: str = Field(min_length=6, max_length=600)


@router.get("")
def list_complaints(user: dict = Depends(get_current_user)) -> dict:
    with store.lock:
        if user.get("role") == "admin":
            items = list(store.complaints)
        else:
            items = [c for c in store.complaints if c["reporterId"] == user["id"]]
    return {"data": items}


@router.post("", status_code=status.HTTP_201_CREATED)
def create_complaint(
    payload: ComplaintCreateRequest,
    user: dict = Depends(get_current_user),
) -> dict:
    if payload.evidencePhoto and not payload.evidencePhoto.startswith("data:image/"):
        raise HTTPException(status_code=422, detail="Evidence must be a valid data:image upload")

    now = _now_iso()
    complaint = {
        "id": f"cmp-{uuid4().hex[:6]}",
        "reporterId": user["id"],
        "reporterName": user["name"],
        "reporterRole": user["role"],
        "category": payload.category,
        "orderId": payload.orderId,
        "subject": payload.subject,
        "description": payload.description,
        "hasEvidencePhoto": bool(payload.evidencePhoto),
        "evidencePhoto": payload.evidencePhoto,
        "status": "open",
        "resolutionNotes": None,
        "appealed": False,
        "appealNote": None,
        "createdAt": now,
        "updatedAt": now,
    }
    with store.lock:
        store.complaints.insert(0, complaint)
        store.log_audit(user["id"], "complaint_created", "complaint", complaint["id"], {"category": payload.category})
        store.save()
    return complaint


@router.patch("/{complaint_id}/review")
def admin_review_complaint(
    complaint_id: str,
    payload: ComplaintReviewRequest,
    user: dict = Depends(get_current_user),
) -> dict:
    if user.get("role") != "admin":
        raise HTTPException(status_code=403, detail="Admin access required to review disputes")
    with store.lock:
        cmp_row = next((c for c in store.complaints if c["id"] == complaint_id), None)
        if not cmp_row:
            raise HTTPException(status_code=404, detail="Complaint not found")
        cmp_row["status"] = payload.status
        cmp_row["resolutionNotes"] = payload.resolutionNotes
        cmp_row["reviewedBy"] = user["name"]
        cmp_row["updatedAt"] = _now_iso()
        store.notify_user(
            cmp_row["reporterId"],
            "complaint_update",
            f"Dispute {complaint_id} updated: {payload.status}",
            f"शिकायत {complaint_id} अपडेट: {payload.status}",
            payload.resolutionNotes,
            payload.resolutionNotes,
        )
        store.log_audit(user["id"], "complaint_reviewed", "complaint", complaint_id, {"status": payload.status})
        store.save()
        return cmp_row


@router.post("/{complaint_id}/appeal")
def appeal_complaint(
    complaint_id: str,
    payload: ComplaintAppealRequest,
    user: dict = Depends(get_current_user),
) -> dict:
    with store.lock:
        cmp_row = next((c for c in store.complaints if c["id"] == complaint_id), None)
        if not cmp_row:
            raise HTTPException(status_code=404, detail="Complaint not found")
        if cmp_row["reporterId"] != user["id"]:
            raise HTTPException(status_code=403, detail="Only the original reporter can submit an appeal")
        if cmp_row["appealed"]:
            raise HTTPException(status_code=409, detail="Appeal already submitted")
        cmp_row["appealed"] = True
        cmp_row["appealNote"] = payload.appealNote
        cmp_row["status"] = "under_review"
        cmp_row["updatedAt"] = _now_iso()
        store.log_audit(user["id"], "complaint_appealed", "complaint", complaint_id, {})
        store.save()
        return cmp_row
