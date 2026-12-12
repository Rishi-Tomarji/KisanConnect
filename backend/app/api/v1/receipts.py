from __future__ import annotations

from uuid import uuid4

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field

from app.core.deps import get_current_user
from app.services.demo_store import _now_iso, store

router = APIRouter(prefix="/receipts", tags=["receipts"])


class ReceiptCreateRequest(BaseModel):
    farmerId: str
    buyerId: str
    cropName: str = Field(min_length=2)
    variety: str = "Standard"
    agreedQuantity: float = Field(gt=0)
    weighedQuantity: float = Field(gt=0)
    unit: str = "quintal"
    ratePerQuintal: float = Field(gt=0)
    deductions: float = Field(default=0, ge=0)
    deductionNote: str = "Standard quality/tare check"
    transportCharges: float = Field(default=0, ge=0)
    paymentStatus: str = "pending"


class ReceiptAdjustmentRequest(BaseModel):
    reason: str = Field(min_length=4, max_length=300)
    deltaAmount: float


@router.get("")
def list_receipts(user: dict = Depends(get_current_user)) -> dict:
    with store.lock:
        if user.get("role") == "admin":
            items = list(store.receipts)
        else:
            items = [
                r
                for r in store.receipts
                if r["farmerId"] == user["id"] or r["buyerId"] == user["id"]
            ]
    return {"data": items}


@router.post("", status_code=status.HTTP_201_CREATED)
def create_receipt(
    payload: ReceiptCreateRequest,
    user: dict = Depends(get_current_user),
) -> dict:
    if user.get("role") != "admin" and not (
        user.get("role") == "farmer" and payload.farmerId == user["id"]
    ):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only the selling farmer or admin can issue a digital receipt",
        )
    with store.lock:
        farmer = store.users.get(payload.farmerId, {"name": "Farmer"})
        buyer = store.users.get(payload.buyerId, {"name": "Buyer"})
        receipt = store.create_receipt_internal(
            order_id=None,
            farmer_id=payload.farmerId,
            farmer_name=farmer.get("name", "Farmer"),
            buyer_id=payload.buyerId,
            buyer_name=buyer.get("name", "Buyer"),
            crop_name=payload.cropName,
            variety=payload.variety,
            agreed_quantity=payload.agreedQuantity,
            weighed_quantity=payload.weighedQuantity,
            unit=payload.unit,
            rate_per_quintal=payload.ratePerQuintal,
            transport_charges=payload.transportCharges,
            deductions=payload.deductions,
            deduction_note=payload.deductionNote,
            payment_status=payload.paymentStatus,
        )
        store.log_audit(user["id"], "receipt_created", "receipt", receipt["id"], {"final": receipt["finalPayable"]})
        store.save()
        return receipt


@router.get("/{receipt_id}")
def get_receipt(receipt_id: str, user: dict = Depends(get_current_user)) -> dict:
    with store.lock:
        receipt = next((r for r in store.receipts if r["id"] == receipt_id), None)
        if not receipt:
            raise HTTPException(status_code=404, detail="Receipt not found")
        if (
            user.get("role") != "admin"
            and receipt["farmerId"] != user["id"]
            and receipt["buyerId"] != user["id"]
        ):
            raise HTTPException(status_code=403, detail="Not authorized to view this receipt")
        return receipt


@router.patch("/{receipt_id}")
def block_direct_receipt_edit(receipt_id: str, _: dict = Depends(get_current_user)) -> None:
    raise HTTPException(
        status_code=status.HTTP_403_FORBIDDEN,
        detail="Confirmed receipts are immutable. Use POST /receipts/{id}/adjustments to create an auditable adjustment record.",
    )


@router.post("/{receipt_id}/adjustments", status_code=status.HTTP_201_CREATED)
def add_receipt_adjustment(
    receipt_id: str,
    payload: ReceiptAdjustmentRequest,
    user: dict = Depends(get_current_user),
) -> dict:
    with store.lock:
        receipt = next((r for r in store.receipts if r["id"] == receipt_id), None)
        if not receipt:
            raise HTTPException(status_code=404, detail="Receipt not found")
        if (
            user.get("role") != "admin"
            and receipt["farmerId"] != user["id"]
            and receipt["buyerId"] != user["id"]
        ):
            raise HTTPException(status_code=403, detail="Not authorized to record adjustment")

        adj = {
            "id": f"adj-{uuid4().hex[:6]}",
            "actorId": user["id"],
            "actorName": user["name"],
            "reason": payload.reason,
            "deltaAmount": round(float(payload.deltaAmount), 2),
            "createdAt": _now_iso(),
        }
        receipt.setdefault("adjustments", []).append(adj)
        receipt["finalPayable"] = round(max(0.0, float(receipt["finalPayable"]) + adj["deltaAmount"]), 2)
        store.log_audit(
            user["id"],
            "receipt_adjustment_recorded",
            "receipt",
            receipt_id,
            {"delta": adj["deltaAmount"], "reason": payload.reason},
        )
        store.save()
        return receipt
