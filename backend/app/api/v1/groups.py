from __future__ import annotations

from uuid import uuid4

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field

from app.core.deps import get_current_user
from app.services.demo_store import _now_iso, store

router = APIRouter(prefix="/groups", tags=["groups"])


class GroupCreateRequest(BaseModel):
    title: str = Field(min_length=3, max_length=200)
    cropName: str = Field(min_length=2)
    variety: str = "Standard"
    targetQuantity: float = Field(gt=0)
    askingPrice: float = Field(gt=0)
    initialContribution: float = Field(gt=0)
    isFpoCooperative: bool = False
    fpoName: str = ""


class GroupContributeRequest(BaseModel):
    quantity: float = Field(gt=0)


class GroupBuyRequest(BaseModel):
    quantity: float = Field(gt=0)
    buyerNotes: str = ""


@router.get("")
def list_groups() -> dict:
    with store.lock:
        return {"data": list(store.group_listings)}


@router.post("", status_code=status.HTTP_201_CREATED)
def create_group(
    payload: GroupCreateRequest,
    user: dict = Depends(get_current_user),
) -> dict:
    if user.get("role") not in ("farmer", "admin"):
        raise HTTPException(status_code=403, detail="Only farmers can create group pools")
    now = _now_iso()
    group = {
        "id": f"grp-{uuid4().hex[:6]}",
        "title": payload.title,
        "cropName": payload.cropName,
        "variety": payload.variety,
        "village": user.get("village", "Demo Village"),
        "district": user.get("district", "Nashik"),
        "state": user.get("state", "Maharashtra"),
        "unit": "quintal",
        "targetQuantity": float(payload.targetQuantity),
        "pooledQuantity": float(payload.initialContribution),
        "askingPrice": float(payload.askingPrice),
        "status": "open",
        "isFpoCooperative": bool(payload.isFpoCooperative),
        "fpoName": payload.fpoName.strip() or None,
        "groupAdminId": user["id"],
        "groupAdminName": user["name"],
        "contributions": [
            {
                "id": f"gc-{uuid4().hex[:6]}",
                "farmerId": user["id"],
                "farmerName": user["name"],
                "quantity": float(payload.initialContribution),
                "allocatedQuantity": 0.0,
                "payoutAmount": 0.0,
                "createdAt": now,
            }
        ],
        "allocations": [],
        "createdAt": now,
    }
    with store.lock:
        store.group_listings.insert(0, group)
        store.log_audit(user["id"], "group_created", "group", group["id"], {"crop": payload.cropName})
        store.save()
    return group


@router.post("/{group_id}/contribute")
def contribute_to_group(
    group_id: str,
    payload: GroupContributeRequest,
    user: dict = Depends(get_current_user),
) -> dict:
    if user.get("role") not in ("farmer", "admin"):
        raise HTTPException(status_code=403, detail="Only farmers can join a group selling pool")
    with store.lock:
        grp = next((g for g in store.group_listings if g["id"] == group_id), None)
        if not grp:
            raise HTTPException(status_code=404, detail="Group listing not found")
        if grp["status"] != "open":
            raise HTTPException(status_code=400, detail="Group pool is closed")

        existing = next((c for c in grp["contributions"] if c["farmerId"] == user["id"]), None)
        if existing:
            existing["quantity"] = round(float(existing["quantity"]) + float(payload.quantity), 3)
        else:
            grp["contributions"].append(
                {
                    "id": f"gc-{uuid4().hex[:6]}",
                    "farmerId": user["id"],
                    "farmerName": user["name"],
                    "quantity": float(payload.quantity),
                    "allocatedQuantity": 0.0,
                    "payoutAmount": 0.0,
                    "createdAt": _now_iso(),
                }
            )
        grp["pooledQuantity"] = round(sum(float(c["quantity"]) for c in grp["contributions"]), 3)
        store.log_audit(user["id"], "group_contributed", "group", group_id, {"qty": payload.quantity})
        store.save()
        return grp


@router.post("/{group_id}/allocate")
def allocate_group_purchase(
    group_id: str,
    payload: GroupBuyRequest,
    user: dict = Depends(get_current_user),
) -> dict:
    with store.lock:
        grp = next((g for g in store.group_listings if g["id"] == group_id), None)
        if not grp:
            raise HTTPException(status_code=404, detail="Group listing not found")

        available = sum(
            float(c["quantity"]) - float(c["allocatedQuantity"]) for c in grp["contributions"]
        )
        if payload.quantity > available:
            raise HTTPException(
                status_code=400,
                detail=f"Requested {payload.quantity} quintals exceeds unallocated pool ({available})",
            )

        remaining = float(payload.quantity)
        splits = []
        price = float(grp["askingPrice"])
        for c in grp["contributions"]:
            if remaining <= 0:
                break
            c_avail = float(c["quantity"]) - float(c["allocatedQuantity"])
            if c_avail <= 0:
                continue
            take = round(min(remaining, c_avail), 3)
            c["allocatedQuantity"] = round(float(c["allocatedQuantity"]) + take, 3)
            payout = round(take * price, 2)
            c["payoutAmount"] = round(float(c["payoutAmount"]) + payout, 2)
            remaining = round(remaining - take, 3)
            receipt = store.create_receipt_internal(
                order_id=None,
                farmer_id=c["farmerId"],
                farmer_name=c["farmerName"],
                buyer_id=user["id"],
                buyer_name=user["name"],
                crop_name=grp["cropName"],
                variety=grp["variety"],
                agreed_quantity=take,
                weighed_quantity=take,
                unit=grp["unit"],
                rate_per_quintal=price,
                payment_status="pending",
            )
            splits.append(
                {
                    "farmerId": c["farmerId"],
                    "farmerName": c["farmerName"],
                    "allocatedQuantity": take,
                    "payoutAmount": payout,
                    "receiptId": receipt["id"],
                }
            )

        allocation = {
            "id": f"alloc-{uuid4().hex[:6]}",
            "buyerId": user["id"],
            "buyerName": user["name"],
            "quantity": float(payload.quantity),
            "totalAmount": round(float(payload.quantity) * price, 2),
            "splits": splits,
            "notes": payload.buyerNotes,
            "createdAt": _now_iso(),
        }
        grp["allocations"].insert(0, allocation)
        if sum(float(c["quantity"]) - float(c["allocatedQuantity"]) for c in grp["contributions"]) <= 0:
            grp["status"] = "allocated"
        store.log_audit(user["id"], "group_allocated", "group", group_id, {"qty": payload.quantity})
        store.save()
        return {"group": grp, "allocation": allocation}
