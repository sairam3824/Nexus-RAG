from __future__ import annotations

from sqlalchemy.orm import Session

from app.models.entities import AuditEventType, AuditLog


class AuditService:
    def __init__(self, db: Session) -> None:
        self.db = db

    def log(self, *, user_id, event_type: AuditEventType, payload: dict | None = None, document_id=None, conversation_id=None) -> None:
        event = AuditLog(
            user_id=user_id,
            document_id=document_id,
            conversation_id=conversation_id,
            event_type=event_type,
            payload=payload,
        )
        self.db.add(event)
        self.db.commit()
