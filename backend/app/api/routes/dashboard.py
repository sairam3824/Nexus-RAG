from __future__ import annotations

from fastapi import APIRouter, Depends
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.db.session import get_db
from app.models.entities import Conversation, Document, DocumentChunk, KnowledgeBase, ProcessingStatus, User
from app.schemas.documents import DashboardSummaryResponse, DocumentListItem

router = APIRouter()


@router.get("/summary", response_model=DashboardSummaryResponse)
def summary(user: User = Depends(get_current_user), db: Session = Depends(get_db)) -> DashboardSummaryResponse:
    total_documents = db.scalar(select(func.count(Document.id)).where(Document.user_id == user.id)) or 0
    total_knowledge_bases = db.scalar(select(func.count(KnowledgeBase.id)).where(KnowledgeBase.user_id == user.id)) or 0
    total_chunks = (
        db.scalar(select(func.count(DocumentChunk.id)).where(DocumentChunk.user_id == user.id)) or 0
    )
    processing_documents = (
        db.scalar(
            select(func.count(Document.id))
            .where(Document.user_id == user.id)
            .where(Document.status.in_([ProcessingStatus.queued, ProcessingStatus.processing]))
        )
        or 0
    )
    total_conversations = db.scalar(select(func.count(Conversation.id)).where(Conversation.user_id == user.id)) or 0
    recent = db.scalars(
        select(Document).where(Document.user_id == user.id).order_by(Document.created_at.desc()).limit(5)
    ).all()
    knowledge_base_names = {
        item.id: item.name
        for item in db.scalars(select(KnowledgeBase).where(KnowledgeBase.user_id == user.id)).all()
    }
    breakdown_rows = db.execute(
        select(Document.status, func.count(Document.id)).where(Document.user_id == user.id).group_by(Document.status)
    ).all()
    return DashboardSummaryResponse(
        total_documents=total_documents,
        total_knowledge_bases=total_knowledge_bases,
        total_chunks=total_chunks,
        processing_documents=processing_documents,
        total_conversations=total_conversations,
        recent_uploads=[
            DocumentListItem(
                id=item.id,
                knowledge_base_id=item.knowledge_base_id,
                knowledge_base_name=knowledge_base_names.get(item.knowledge_base_id, "Unknown"),
                file_name=item.file_name,
                mime_type=item.mime_type,
                source_type=item.source_type,
                status=item.status,
                page_count=item.page_count,
                chunk_count=item.chunk_count,
                created_at=item.created_at,
                updated_at=item.updated_at,
                error_message=item.error_message,
            )
            for item in recent
        ],
        status_breakdown=[{"status": status.value, "count": count} for status, count in breakdown_rows],
    )
