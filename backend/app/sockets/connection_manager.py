import logging
from fastapi import WebSocket

logger = logging.getLogger(__name__)


class ConnectionManager:
    """Manages active WebSocket connections for chat conversations."""

    def __init__(self) -> None:
        self.conversations: dict[str, set[WebSocket]] = {}

    async def connect(self, conversation_id: str, websocket: WebSocket) -> None:
        await websocket.accept()
        self.conversations.setdefault(conversation_id, set()).add(websocket)
        logger.info("WebSocket connected to conversation %s", conversation_id)

    def disconnect(self, conversation_id: str, websocket: WebSocket) -> None:
        sockets = self.conversations.get(conversation_id)
        if sockets:
            sockets.discard(websocket)
            if not sockets:
                del self.conversations[conversation_id]

    async def broadcast(self, conversation_id: str, payload: dict) -> None:
        for ws in list(self.conversations.get(conversation_id, set())):
            try:
                await ws.send_json(payload)
            except Exception:
                self.disconnect(conversation_id, ws)


manager = ConnectionManager()
