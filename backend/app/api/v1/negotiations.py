from typing import Literal
from uuid import uuid4

from fastapi import APIRouter, Depends, HTTPException, WebSocket, WebSocketDisconnect, status
from pydantic import BaseModel, Field

from app.core.deps import get_current_user
from app.core.security import TokenError, verify_token
from app.services.demo_store import _now_iso, store
from app.sockets.connection_manager import manager

router = APIRouter(prefix="/negotiations", tags=["negotiations"])


class OfferCreateRequest(BaseModel):
    conversationId: str | None = None
    productId: str
    amount: float = Field(gt=0)
    quantity: float = Field(default=1, gt=0)
    unit: str = "quintal"
    message: str = ""


class OfferRespondRequest(BaseModel):
    action: Literal["accept", "reject", "counter"]
    counterAmount: float | None = Field(default=None, gt=0)
    message: str | None = None


class MessageCreateRequest(BaseModel):
    content: str = Field(min_length=1, max_length=2000)


@router.get("")
def list_offers(user: dict = Depends(get_current_user)) -> dict:
    with store.lock:
        if user.get("role") == "admin":
            return {"data": list(store.offers)}
        items = [
            o
            for o in store.offers
            if o["fromUserId"] == user["id"] or o["toUserId"] == user["id"]
        ]
        return {"data": items}


@router.post("/offers", status_code=status.HTTP_201_CREATED)
def create_offer(
    payload: OfferCreateRequest,
    user: dict = Depends(get_current_user),
) -> dict:
    product = store.get_product(payload.productId)
    if not product:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Product not found")
    conv_id = payload.conversationId or "conv-1"
    now = _now_iso()
    offer = {
        "id": f"offer-{uuid4().hex[:6]}",
        "conversationId": conv_id,
        "productId": product["id"],
        "productName": product["name"],
        "fromUserId": user["id"],
        "fromUserName": user["name"],
        "toUserId": product["farmerId"],
        "amount": payload.amount,
        "quantity": payload.quantity,
        "unit": payload.unit or product["unit"],
        "originalPrice": product["price"],
        "status": "pending",
        "message": payload.message or f"Offer of ₹{payload.amount}/{payload.unit}",
        "createdAt": now,
        "updatedAt": now,
    }
    with store.lock:
        store.offers.insert(0, offer)
        if not any(c["id"] == conv_id for c in store.conversations):
            store.conversations.append(
                {
                    "id": conv_id,
                    "productId": product["id"],
                    "productName": product["name"],
                    "participants": [
                        {"userId": user["id"], "name": user["name"], "role": user["role"], "isOnline": True},
                        {"userId": product["farmerId"], "name": product.get("farmerName", "Farmer"), "role": "farmer", "isOnline": True},
                    ],
                    "unreadCount": 0,
                    "createdAt": now,
                    "updatedAt": now,
                }
            )
        store.messages.setdefault(conv_id, []).append(
            {
                "id": f"msg-{uuid4().hex[:6]}",
                "conversationId": conv_id,
                "senderId": user["id"],
                "senderName": user["name"],
                "content": f"Price Offer: ₹{payload.amount}/{offer['unit']} for {payload.quantity} {offer['unit']} — {offer['message']}",
                "type": "offer",
                "createdAt": now,
            }
        )
    return offer


@router.post("/offers/{offer_id}/respond")
def respond_offer(
    offer_id: str,
    payload: OfferRespondRequest,
    user: dict = Depends(get_current_user),
) -> dict:
    with store.lock:
        offer = next((o for o in store.offers if o["id"] == offer_id), None)
        if not offer:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Offer not found")
        is_admin = user.get("role") == "admin"
        if not is_admin and user["id"] not in (offer["toUserId"], offer["fromUserId"]):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Only offer participants can respond",
            )
        if payload.action == "accept" and offer["status"] == "pending" and user["id"] == offer["fromUserId"] and not is_admin:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Cannot accept your own pending offer",
            )
        now = _now_iso()
        if payload.action == "accept":
            offer["status"] = "accepted"
        elif payload.action == "reject":
            offer["status"] = "rejected"
        elif payload.action == "counter":
            if payload.counterAmount is None:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail="counterAmount is required for counter offers",
                )
            offer["status"] = "countered"
            offer["amount"] = payload.counterAmount
        offer["respondedAt"] = now
        offer["updatedAt"] = now
        if payload.message:
            offer["message"] = payload.message

        conv_id = offer["conversationId"]
        store.messages.setdefault(conv_id, []).append(
            {
                "id": f"msg-{uuid4().hex[:6]}",
                "conversationId": conv_id,
                "senderId": user["id"],
                "senderName": user["name"],
                "content": f"Offer {offer['status']}: ₹{offer['amount']}/{offer['unit']}",
                "type": "system",
                "createdAt": now,
            }
        )
        return offer


def _is_conv_participant(conv: dict, user: dict) -> bool:
    if user.get("role") == "admin":
        return True
    return any(p.get("userId") == user["id"] for p in conv.get("participants", []))


@router.get("/conversations")
def list_conversations(user: dict = Depends(get_current_user)) -> dict:
    with store.lock:
        convs = []
        for conv in store.conversations:
            if not _is_conv_participant(conv, user):
                continue
            msgs = store.messages.get(conv["id"], [])
            convs.append({**conv, "lastMessage": msgs[-1] if msgs else None})
        return {"data": convs}


@router.get("/conversations/{conversation_id}/messages")
def get_messages(
    conversation_id: str,
    user: dict = Depends(get_current_user),
) -> dict:
    with store.lock:
        conv = next((c for c in store.conversations if c["id"] == conversation_id), None)
        if conv and not _is_conv_participant(conv, user):
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not a participant in this conversation")
        return {"data": list(store.messages.get(conversation_id, []))}


@router.post("/conversations/{conversation_id}/messages", status_code=status.HTTP_201_CREATED)
async def send_message(
    conversation_id: str,
    payload: MessageCreateRequest,
    user: dict = Depends(get_current_user),
) -> dict:
    now = _now_iso()
    msg = {
        "id": f"msg-{uuid4().hex[:6]}",
        "conversationId": conversation_id,
        "senderId": user["id"],
        "senderName": user["name"],
        "content": payload.content,
        "type": "text",
        "createdAt": now,
    }
    with store.lock:
        conv = next((c for c in store.conversations if c["id"] == conversation_id), None)
        if conv is not None and not _is_conv_participant(conv, user):
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not a participant in this conversation")
        if conv is None:
            store.conversations.append(
                {
                    "id": conversation_id,
                    "productId": "prod-1",
                    "productName": "Farm Produce Inquiry",
                    "participants": [
                        {"userId": user["id"], "name": user["name"], "role": user["role"], "isOnline": True}
                    ],
                    "unreadCount": 0,
                    "createdAt": now,
                    "updatedAt": now,
                }
            )
        store.messages.setdefault(conversation_id, []).append(msg)
    await manager.broadcast(conversation_id, {"type": "new_message", "data": msg})
    return msg


@router.websocket("/ws/{conversation_id}")
async def chat_websocket(websocket: WebSocket, conversation_id: str) -> None:
    token = websocket.query_params.get("token", "")
    if not token:
        await websocket.close(code=1008)
        return
    try:
        payload = verify_token(token)
        if store.is_token_revoked(payload.get("jti")):
            await websocket.close(code=1008)
            return
        user = store.get_user(str(payload.get("sub", "")))
        if not user or not user.get("isActive", True):
            await websocket.close(code=1008)
            return
        with store.lock:
            conv = next((c for c in store.conversations if c["id"] == conversation_id), None)
            if conv is not None and not _is_conv_participant(conv, user):
                await websocket.close(code=1008)
                return
    except TokenError:
        await websocket.close(code=1008)
        return

    await manager.connect(conversation_id, websocket)
    try:
        while True:
            data = await websocket.receive_json()
            if not isinstance(data, dict):
                continue
            safe_event = {
                "type": str(data.get("type", "message"))[:40],
                "senderId": user["id"],
                "senderName": user["name"],
                "content": str(data.get("content", ""))[:2000],
            }
            await manager.broadcast(conversation_id, safe_event)
    except WebSocketDisconnect:
        manager.disconnect(conversation_id, websocket)
