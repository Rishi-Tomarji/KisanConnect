from typing import Literal

from fastapi import APIRouter, Depends
from pydantic import BaseModel, Field

from app.core.deps import get_current_user
from app.services.demo_store import store
from app.services.translate_service import translate_text

router = APIRouter(prefix="/translate", tags=["translate"])


class TranslateRequest(BaseModel):
    text: str = Field(max_length=5000)
    targetLanguage: Literal["hi", "en"] = "hi"


@router.post("")
def translate(payload: TranslateRequest) -> dict:
    return translate_text(payload.text, target_lang=payload.targetLanguage)


@router.get("/notifications")
def list_notifications(user: dict = Depends(get_current_user)) -> dict:
    with store.lock:
        items = [n for n in store.notifications if n["userId"] == user["id"]]
    return {"data": items}


@router.post("/notifications/{notif_id}/read")
def mark_notification_read(notif_id: str, user: dict = Depends(get_current_user)) -> dict:
    with store.lock:
        notif = next(
            (n for n in store.notifications if n["id"] == notif_id and n["userId"] == user["id"]),
            None,
        )
        if notif:
            notif["read"] = True
            store.save()
    return {"status": "ok"}
