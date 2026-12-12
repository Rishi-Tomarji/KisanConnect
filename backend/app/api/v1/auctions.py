from __future__ import annotations

from datetime import datetime, timedelta, timezone
from typing import Literal
from uuid import uuid4

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field

from app.core.deps import get_current_user, get_optional_user
from app.services.demo_store import _now_iso, store
from app.services.seed_data import _pick_crop_image

router = APIRouter(prefix="/auctions", tags=["auctions"])


class AuctionCreateRequest(BaseModel):
    cropName: str = Field(min_length=2, max_length=160)
    variety: str = "Standard"
    qualityGrade: str = "Grade A"
    totalQuantity: float = Field(gt=0)
    unit: str = "quintal"
    reservePrice: float = Field(gt=0)
    minIncrement: float = Field(default=25, gt=0)
    biddingMode: Literal["open", "sealed"] = "open"
    allowNegotiation: bool = True
    durationHours: int = Field(default=48, ge=1, le=720)


class AuctionStatusRequest(BaseModel):
    status: Literal["active", "paused", "closed"]


class BidCreateRequest(BaseModel):
    priceAmount: float = Field(gt=0)
    priceUnit: Literal["quintal", "kg"] = "quintal"
    quantity: float = Field(gt=0)
    pickupDate: str | None = None
    paymentTerms: str = "Instant UPI on weighing"
    note: str = ""


class BidRespondRequest(BaseModel):
    action: Literal["accept", "reject", "counter"]
    counterPricePerQuintal: float | None = Field(default=None, gt=0)
    note: str | None = None


class BulkRequirementCreateRequest(BaseModel):
    cropName: str = Field(min_length=2)
    variety: str = "Standard"
    requiredQuantity: float = Field(gt=0)
    targetPricePerQuintal: float = Field(gt=0)
    deliveryLocation: str = Field(min_length=2)
    neededByDate: str
    paymentTerms: str = "Same-day UPI after weighing"


class FarmerOfferCreateRequest(BaseModel):
    quantity: float = Field(gt=0)
    pricePerQuintal: float = Field(gt=0)
    pickupDate: str
    paymentTerms: str = "Same-day UPI"


def _parse_dt(val: str) -> datetime:
    return datetime.fromisoformat(val.replace("Z", "+00:00"))


def _serialize_auction(auction: dict, viewer: dict | None) -> dict:
    is_owner_or_admin = viewer is not None and (
        viewer["id"] == auction["farmerId"] or viewer.get("role") == "admin"
    )
    auction_bids = [b for b in store.bids if b["auctionId"] == auction["id"]]
    active_bids = [b for b in auction_bids if b["status"] in ("active", "countered", "accepted")]
    highest = max((b["pricePerQuintal"] for b in active_bids), default=None)

    if auction["biddingMode"] == "sealed" and not is_owner_or_admin:
        visible_bids = [b for b in auction_bids if viewer and b["buyerId"] == viewer["id"]]
        display_highest = None
    else:
        visible_bids = auction_bids
        display_highest = highest

    visible_bids_sorted = sorted(
        visible_bids, key=lambda b: (b["pricePerQuintal"], b["createdAt"]), reverse=True
    )

    return {
        **auction,
        "bidCount": len(active_bids),
        "interestedBuyers": len({b["buyerId"] for b in active_bids}),
        "highestBidPerQuintal": display_highest,
        "highestBidPerKg": round(display_highest / 100.0, 2) if display_highest else None,
        "bids": visible_bids_sorted,
    }


@router.get("")
def list_auctions(viewer: dict | None = Depends(get_optional_user)) -> dict:
    with store.lock:
        items = [_serialize_auction(a, viewer) for a in store.auctions]
    return {"data": items}


@router.post("", status_code=status.HTTP_201_CREATED)
def create_auction(
    payload: AuctionCreateRequest,
    user: dict = Depends(get_current_user),
) -> dict:
    if user.get("role") not in ("farmer", "admin"):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only farmers can create crop auctions",
        )
    now = datetime.now(timezone.utc)
    auction = {
        "id": f"auc-{uuid4().hex[:6]}",
        "farmerId": user["id"],
        "farmerName": user["name"],
        "village": user.get("village", "Demo Village"),
        "district": user.get("district", "Nashik"),
        "state": user.get("state", "Maharashtra"),
        "cropName": payload.cropName,
        "variety": payload.variety,
        "qualityGrade": payload.qualityGrade,
        "image": _pick_crop_image(payload.cropName),
        "totalQuantity": float(payload.totalQuantity),
        "availableQuantity": float(payload.totalQuantity),
        "unit": payload.unit,
        "reservePrice": float(payload.reservePrice),
        "minIncrement": float(payload.minIncrement),
        "biddingMode": payload.biddingMode,
        "allowNegotiation": payload.allowNegotiation,
        "status": "active",
        "startsAt": now.isoformat(),
        "endsAt": (now + timedelta(hours=payload.durationHours)).isoformat(),
        "createdAt": now.isoformat(),
    }
    with store.lock:
        store.auctions.insert(0, auction)
        store.log_audit(user["id"], "auction_created", "auction", auction["id"], {"crop": payload.cropName})
        store.save()
        return _serialize_auction(auction, user)


@router.get("/requirements")
def list_buyer_requirements() -> dict:
    with store.lock:
        return {"data": list(store.buyer_requirements)}


@router.post("/requirements", status_code=status.HTTP_201_CREATED)
def create_buyer_requirement(
    payload: BulkRequirementCreateRequest,
    user: dict = Depends(get_current_user),
) -> dict:
    req = {
        "id": f"req-{uuid4().hex[:6]}",
        "buyerId": user["id"],
        "buyerName": user["name"],
        "buyerType": user.get("consumerProfile", {}).get("buyerType", "Bulk Buyer"),
        "buyerReliability": user.get("consumerProfile", {}).get("reliabilityScore", 92),
        "cropName": payload.cropName,
        "variety": payload.variety,
        "requiredQuantity": float(payload.requiredQuantity),
        "unit": "quintal",
        "targetPricePerQuintal": float(payload.targetPricePerQuintal),
        "deliveryLocation": payload.deliveryLocation,
        "neededByDate": payload.neededByDate,
        "paymentTerms": payload.paymentTerms,
        "status": "open",
        "offers": [],
        "createdAt": _now_iso(),
    }
    with store.lock:
        store.buyer_requirements.insert(0, req)
        store.log_audit(user["id"], "requirement_created", "requirement", req["id"], {"crop": payload.cropName})
        store.save()
    return req


@router.post("/requirements/{req_id}/offers", status_code=status.HTTP_201_CREATED)
def submit_farmer_offer(
    req_id: str,
    payload: FarmerOfferCreateRequest,
    user: dict = Depends(get_current_user),
) -> dict:
    if user.get("role") not in ("farmer", "admin"):
        raise HTTPException(status_code=403, detail="Only farmers can submit offers on buyer requirements")
    with store.lock:
        req = next((r for r in store.buyer_requirements if r["id"] == req_id), None)
        if not req:
            raise HTTPException(status_code=404, detail="Requirement not found")
        if req["buyerId"] == user["id"]:
            raise HTTPException(status_code=400, detail="Buyer cannot submit farmer offer on own requirement")
        if req["status"] != "open":
            raise HTTPException(status_code=400, detail="Requirement is closed")
        offer = {
            "id": f"req-offer-{uuid4().hex[:6]}",
            "farmerId": user["id"],
            "farmerName": user["name"],
            "village": f"{user.get('village', 'Demo Village')}, {user.get('district', 'Nashik')}",
            "quantity": float(payload.quantity),
            "pricePerQuintal": float(payload.pricePerQuintal),
            "pickupDate": payload.pickupDate,
            "paymentTerms": payload.paymentTerms,
            "status": "pending",
            "createdAt": _now_iso(),
        }
        req["offers"].insert(0, offer)
        store.notify_user(
            req["buyerId"],
            "requirement_offer",
            f"New offer ₹{int(offer['pricePerQuintal'])}/qtl from {user['name']}",
            f"{user['name']} से ₹{int(offer['pricePerQuintal'])}/क्विंटल का नया ऑफर आया",
            f"Quantity: {offer['quantity']} quintals.",
            f"मात्रा: {offer['quantity']} क्विंटल।",
        )
        store.save()
        return offer


@router.post("/requirements/{req_id}/offers/{offer_id}/accept")
def accept_farmer_offer(
    req_id: str,
    offer_id: str,
    user: dict = Depends(get_current_user),
) -> dict:
    with store.lock:
        req = next((r for r in store.buyer_requirements if r["id"] == req_id), None)
        if not req:
            raise HTTPException(status_code=404, detail="Requirement not found")
        if req["buyerId"] != user["id"] and user.get("role") != "admin":
            raise HTTPException(status_code=403, detail="Only requirement owner can accept")
        offer = next((o for o in req["offers"] if o["id"] == offer_id), None)
        if not offer:
            raise HTTPException(status_code=404, detail="Offer not found")
        if offer["status"] == "accepted":
            raise HTTPException(status_code=409, detail="Offer already accepted")
        offer["status"] = "accepted"
        req["status"] = "fulfilled"
        receipt = store.create_receipt_internal(
            order_id=None,
            farmer_id=offer["farmerId"],
            farmer_name=offer["farmerName"],
            buyer_id=req["buyerId"],
            buyer_name=req["buyerName"],
            crop_name=req["cropName"],
            variety=req["variety"],
            agreed_quantity=offer["quantity"],
            weighed_quantity=offer["quantity"],
            unit="quintal",
            rate_per_quintal=offer["pricePerQuintal"],
            payment_status="pending",
        )
        store.notify_user(
            offer["farmerId"],
            "offer_accepted",
            f"Bulk offer accepted by {req['buyerName']}",
            f"{req['buyerName']} ने आपका थोक ऑफर स्वीकार किया",
            f"Receipt {receipt['receiptNumber']} generated.",
            f"रसीद {receipt['receiptNumber']} बन गई है।",
        )
        store.log_audit(user["id"], "requirement_offer_accepted", "requirement", req_id, {"offerId": offer_id})
        store.save()
        return {"offer": offer, "receipt": receipt}


@router.get("/{auction_id}")
def get_auction(auction_id: str, viewer: dict | None = Depends(get_optional_user)) -> dict:
    with store.lock:
        auction = next((a for a in store.auctions if a["id"] == auction_id), None)
        if not auction:
            raise HTTPException(status_code=404, detail="Auction not found")
        return _serialize_auction(auction, viewer)


@router.patch("/{auction_id}/status")
def update_auction_status(
    auction_id: str,
    payload: AuctionStatusRequest,
    user: dict = Depends(get_current_user),
) -> dict:
    with store.lock:
        auction = next((a for a in store.auctions if a["id"] == auction_id), None)
        if not auction:
            raise HTTPException(status_code=404, detail="Auction not found")
        if auction["farmerId"] != user["id"] and user.get("role") != "admin":
            raise HTTPException(status_code=403, detail="Only the listing farmer can update auction status")
        auction["status"] = payload.status
        store.log_audit(user["id"], "auction_status_changed", "auction", auction_id, {"status": payload.status})
        store.save()
        return _serialize_auction(auction, user)


@router.post("/{auction_id}/bids", status_code=status.HTTP_201_CREATED)
def place_bid(
    auction_id: str,
    payload: BidCreateRequest,
    user: dict = Depends(get_current_user),
) -> dict:
    price_per_quintal = (
        round(payload.priceAmount * 100.0, 2)
        if payload.priceUnit == "kg"
        else round(payload.priceAmount, 2)
    )
    now = datetime.now(timezone.utc)

    with store.lock:
        auction = next((a for a in store.auctions if a["id"] == auction_id), None)
        if not auction:
            raise HTTPException(status_code=404, detail="Auction not found")
        if user["id"] == auction["farmerId"]:
            raise HTTPException(status_code=400, detail="Farmer cannot bid on their own listing")
        if auction["status"] != "active":
            raise HTTPException(status_code=400, detail=f"Auction is {auction['status']}")
        if now < _parse_dt(auction["startsAt"]):
            raise HTTPException(status_code=400, detail="Auction has not started yet")
        if now > _parse_dt(auction["endsAt"]):
            raise HTTPException(status_code=400, detail="Auction has ended")
        if payload.quantity > float(auction["availableQuantity"]):
            raise HTTPException(
                status_code=400,
                detail=f"Requested {payload.quantity} exceeds available quantity ({auction['availableQuantity']})",
            )
        if price_per_quintal < float(auction["reservePrice"]):
            raise HTTPException(
                status_code=400,
                detail=f"Bid ₹{price_per_quintal}/quintal is below reserve price ₹{auction['reservePrice']}",
            )

        active_bids = [
            b
            for b in store.bids
            if b["auctionId"] == auction_id and b["status"] in ("active", "countered")
        ]

        # Duplicate bid guard
        if any(
            b["buyerId"] == user["id"]
            and float(b["pricePerQuintal"]) == price_per_quintal
            and float(b["quantity"]) == float(payload.quantity)
            for b in active_bids
        ):
            raise HTTPException(status_code=409, detail="Duplicate bid already submitted")

        prev_highest_bid = max(active_bids, key=lambda b: b["pricePerQuintal"], default=None)
        if auction["biddingMode"] == "open" and prev_highest_bid is not None:
            min_required = float(prev_highest_bid["pricePerQuintal"]) + float(auction["minIncrement"])
            if price_per_quintal < min_required:
                raise HTTPException(
                    status_code=400,
                    detail=f"Open auction requires at least ₹{min_required}/quintal (min increment ₹{auction['minIncrement']})",
                )

        bid = {
            "id": f"bid-{uuid4().hex[:6]}",
            "auctionId": auction_id,
            "buyerId": user["id"],
            "buyerName": user["name"],
            "buyerReliability": user.get("consumerProfile", {}).get("reliabilityScore", 92),
            "pricePerQuintal": price_per_quintal,
            "pricePerKg": round(price_per_quintal / 100.0, 2),
            "quantity": float(payload.quantity),
            "totalValue": round(price_per_quintal * float(payload.quantity), 2),
            "pickupDate": payload.pickupDate or (now + timedelta(days=1)).strftime("%Y-%m-%d"),
            "paymentTerms": payload.paymentTerms,
            "status": "active",
            "note": payload.note,
            "createdAt": now.isoformat(),
        }
        store.bids.insert(0, bid)

        # Notify farmer
        store.notify_user(
            auction["farmerId"],
            "bid",
            f"New bid ₹{int(price_per_quintal)}/qtl from {user['name']}",
            f"{user['name']} से ₹{int(price_per_quintal)}/क्विंटल की नई बोली आई",
            f"{auction['cropName']} · {payload.quantity} {auction['unit']}.",
            f"{auction['cropName']} · {payload.quantity} {auction['unit']}।",
        )
        # Notify outbid buyer in open auctions
        if (
            auction["biddingMode"] == "open"
            and prev_highest_bid is not None
            and prev_highest_bid["buyerId"] != user["id"]
        ):
            store.notify_user(
                prev_highest_bid["buyerId"],
                "outbid",
                f"You were outbid on {auction['cropName']}",
                f"{auction['cropName']} पर आपकी बोली से ऊंची बोली लगी है",
                f"New highest bid: ₹{int(price_per_quintal)}/quintal.",
                f"नई सबसे ऊंची बोली: ₹{int(price_per_quintal)}/क्विंटल।",
            )

        store.log_audit(user["id"], "bid_placed", "bid", bid["id"], {"auctionId": auction_id, "price": price_per_quintal})
        store.save()
        return bid


@router.post("/{auction_id}/bids/{bid_id}/withdraw")
def withdraw_bid(
    auction_id: str,
    bid_id: str,
    user: dict = Depends(get_current_user),
) -> dict:
    with store.lock:
        auction = next((a for a in store.auctions if a["id"] == auction_id), None)
        if not auction:
            raise HTTPException(status_code=404, detail="Auction not found")
        if auction["status"] == "closed":
            raise HTTPException(status_code=400, detail="Cannot withdraw after auction closes")
        bid = next((b for b in store.bids if b["id"] == bid_id and b["auctionId"] == auction_id), None)
        if not bid:
            raise HTTPException(status_code=404, detail="Bid not found")
        if bid["buyerId"] != user["id"]:
            raise HTTPException(status_code=403, detail="Only bidder can withdraw their bid")
        if bid["status"] == "accepted":
            raise HTTPException(status_code=400, detail="Accepted bid cannot be withdrawn")
        bid["status"] = "withdrawn"
        store.log_audit(user["id"], "bid_withdrawn", "bid", bid_id, {"auctionId": auction_id})
        store.save()
        return bid


@router.post("/{auction_id}/bids/{bid_id}/respond")
def respond_to_bid(
    auction_id: str,
    bid_id: str,
    payload: BidRespondRequest,
    user: dict = Depends(get_current_user),
) -> dict:
    with store.lock:
        auction = next((a for a in store.auctions if a["id"] == auction_id), None)
        if not auction:
            raise HTTPException(status_code=404, detail="Auction not found")
        if auction["farmerId"] != user["id"] and user.get("role") != "admin":
            raise HTTPException(status_code=403, detail="Only the listing farmer can respond to bids")
        bid = next((b for b in store.bids if b["id"] == bid_id and b["auctionId"] == auction_id), None)
        if not bid:
            raise HTTPException(status_code=404, detail="Bid not found")
        if bid["status"] in ("accepted", "withdrawn", "rejected"):
            raise HTTPException(status_code=409, detail=f"Bid already {bid['status']}")

        if payload.action == "reject":
            bid["status"] = "rejected"
            store.notify_user(
                bid["buyerId"],
                "bid_rejected",
                f"Bid on {auction['cropName']} was declined",
                f"{auction['cropName']} पर आपकी बोली अस्वीकार की गई",
                payload.note or "Farmer chose another offer.",
                payload.note or "किसान ने दूसरा प्रस्ताव चुना।",
            )
            store.log_audit(user["id"], "bid_rejected", "bid", bid_id, {"auctionId": auction_id})
            store.save()
            return {"bid": bid}

        if payload.action == "counter":
            if not auction.get("allowNegotiation", True):
                raise HTTPException(status_code=400, detail="Negotiation is disabled for this auction")
            if payload.counterPricePerQuintal is None:
                raise HTTPException(status_code=400, detail="counterPricePerQuintal required")
            bid["status"] = "countered"
            bid["pricePerQuintal"] = float(payload.counterPricePerQuintal)
            bid["pricePerKg"] = round(float(payload.counterPricePerQuintal) / 100.0, 2)
            bid["totalValue"] = round(float(payload.counterPricePerQuintal) * float(bid["quantity"]), 2)
            store.notify_user(
                bid["buyerId"],
                "counter_offer",
                f"Farmer countered at ₹{int(bid['pricePerQuintal'])}/qtl",
                f"किसान ने ₹{int(bid['pricePerQuintal'])}/क्विंटल का काउंटर ऑफर भेजा",
                payload.note or "Review updated offer.",
                payload.note or "नया भाव जांचें।",
            )
            store.log_audit(user["id"], "bid_countered", "bid", bid_id, {"price": bid["pricePerQuintal"]})
            store.save()
            return {"bid": bid}

        # Explicit farmer acceptance creates deal + locks quantity against double-selling
        qty = float(bid["quantity"])
        if qty > float(auction["availableQuantity"]):
            raise HTTPException(
                status_code=409,
                detail="Available quantity already allocated to another accepted bid",
            )
        auction["availableQuantity"] = round(float(auction["availableQuantity"]) - qty, 3)
        if auction["availableQuantity"] <= 0:
            auction["status"] = "closed"
        bid["status"] = "accepted"

        order_id = f"ord-{uuid4().hex[:6]}"
        receipt = store.create_receipt_internal(
            order_id=order_id,
            farmer_id=auction["farmerId"],
            farmer_name=auction["farmerName"],
            buyer_id=bid["buyerId"],
            buyer_name=bid["buyerName"],
            crop_name=auction["cropName"],
            variety=auction["variety"],
            agreed_quantity=qty,
            weighed_quantity=qty,
            unit=auction["unit"],
            rate_per_quintal=float(bid["pricePerQuintal"]),
            payment_status="pending",
        )
        order = {
            "id": order_id,
            "orderNumber": f"KC-2026-{1002 + len(store.orders)}",
            "buyerId": bid["buyerId"],
            "buyerName": bid["buyerName"],
            "farmerId": auction["farmerId"],
            "farmerName": auction["farmerName"],
            "items": [
                {
                    "productId": auction["id"],
                    "productName": auction["cropName"],
                    "quantity": qty,
                    "unit": auction["unit"],
                    "unitPrice": bid["pricePerQuintal"],
                    "subtotal": bid["totalValue"],
                }
            ],
            "totalAmount": bid["totalValue"],
            "deliveryAddress": "Pickup / Mandi Gate",
            "paymentMethod": bid["paymentTerms"],
            "status": "confirmed",
            "receiptId": receipt["id"],
            "createdAt": _now_iso(),
            "updatedAt": _now_iso(),
        }
        store.orders.insert(0, order)
        store.notify_user(
            bid["buyerId"],
            "bid_accepted",
            f"Bid accepted for {auction['cropName']}!",
            f"{auction['cropName']} के लिए आपकी बोली स्वीकार हो गई!",
            f"Order {order['orderNumber']} & Receipt {receipt['receiptNumber']} created.",
            f"ऑर्डर {order['orderNumber']} और रसीद {receipt['receiptNumber']} बन गई है।",
        )
        store.log_audit(
            user["id"],
            "bid_accepted",
            "auction",
            auction_id,
            {"bidId": bid_id, "orderId": order_id, "receiptId": receipt["id"]},
        )
        store.save()
        return {"bid": bid, "order": order, "receipt": receipt}
