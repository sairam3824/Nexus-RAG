from uuid import UUID

from fastapi import APIRouter, Body, Depends, HTTPException, status
from sqlalchemy import case, func, select
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.db.session import get_db
from app.models.entities import Conversation, Document, KnowledgeBase, ProcessingStatus, User
from app.schemas.common import ApiMessage
from app.schemas.knowledge_bases import KnowledgeBaseCreateRequest, KnowledgeBaseResponse, KnowledgeBaseUpdateRequest

router = APIRouter()


@router.get("", response_model=list[KnowledgeBaseResponse])
def list_knowledge_bases(user: User = Depends(get_current_user), db: Session = Depends(get_db)) -> list[KnowledgeBaseResponse]:
    stmt = (
        select(
            KnowledgeBase,
            func.count(func.distinct(Document.id)),
            func.count(func.distinct(Conversation.id)),
            func.count(func.distinct(case((Document.status == ProcessingStatus.completed, Document.id)))),
            func.count(func.distinct(case((Document.status == ProcessingStatus.processing, Document.id)))),
            func.count(func.distinct(case((Document.status == ProcessingStatus.failed, Document.id)))),
        )
        .outerjoin(Document, Document.knowledge_base_id == KnowledgeBase.id)
        .outerjoin(Conversation, Conversation.knowledge_base_id == KnowledgeBase.id)
        .where(KnowledgeBase.user_id == user.id)
        .group_by(KnowledgeBase.id)
        .order_by(KnowledgeBase.created_at.desc())
    )
    rows = db.execute(stmt).all()
    return [
        KnowledgeBaseResponse(
            id=knowledge_base.id,
            name=knowledge_base.name,
            description=knowledge_base.description,
            created_at=knowledge_base.created_at,
            document_count=document_count,
            conversation_count=conversation_count,
            completed_document_count=completed_count,
            processing_document_count=processing_count,
            failed_document_count=failed_count,
            ready=completed_count > 0,
        )
        for knowledge_base, document_count, conversation_count, completed_count, processing_count, failed_count in rows
    ]


@router.post("", response_model=KnowledgeBaseResponse)
def create_knowledge_base(
    payload: KnowledgeBaseCreateRequest = Body(...), user: User = Depends(get_current_user), db: Session = Depends(get_db)
) -> KnowledgeBaseResponse:
    existing = db.scalar(
        select(KnowledgeBase).where(KnowledgeBase.user_id == user.id).where(KnowledgeBase.name == payload.name.strip())
    )
    if existing:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Knowledge base name already exists")

    knowledge_base = KnowledgeBase(
        user_id=user.id,
        name=payload.name.strip(),
        description=payload.description.strip() if payload.description else None,
    )
    db.add(knowledge_base)
    db.commit()
    db.refresh(knowledge_base)
    return KnowledgeBaseResponse(
        id=knowledge_base.id,
        name=knowledge_base.name,
        description=knowledge_base.description,
        created_at=knowledge_base.created_at,
        document_count=0,
        conversation_count=0,
        completed_document_count=0,
        processing_document_count=0,
        failed_document_count=0,
        ready=False,
    )


@router.patch("/{knowledge_base_id}", response_model=KnowledgeBaseResponse)
def update_knowledge_base(
    knowledge_base_id: UUID,
    payload: KnowledgeBaseUpdateRequest = Body(...),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> KnowledgeBaseResponse:
    knowledge_base = db.scalar(
        select(KnowledgeBase).where(KnowledgeBase.id == knowledge_base_id).where(KnowledgeBase.user_id == user.id)
    )
    if not knowledge_base:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Knowledge base not found")

    existing = db.scalar(
        select(KnowledgeBase)
        .where(KnowledgeBase.user_id == user.id)
        .where(KnowledgeBase.name == payload.name.strip())
        .where(KnowledgeBase.id != knowledge_base.id)
    )
    if existing:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Knowledge base name already exists")

    knowledge_base.name = payload.name.strip()
    knowledge_base.description = payload.description.strip() if payload.description else None
    db.add(knowledge_base)
    db.commit()
    db.refresh(knowledge_base)

    document_count = db.scalar(select(func.count(Document.id)).where(Document.knowledge_base_id == knowledge_base.id)) or 0
    conversation_count = db.scalar(
        select(func.count(Conversation.id)).where(Conversation.knowledge_base_id == knowledge_base.id)
    ) or 0
    completed_count = db.scalar(
        select(func.count(Document.id))
        .where(Document.knowledge_base_id == knowledge_base.id)
        .where(Document.status == ProcessingStatus.completed)
    ) or 0
    processing_count = db.scalar(
        select(func.count(Document.id))
        .where(Document.knowledge_base_id == knowledge_base.id)
        .where(Document.status == ProcessingStatus.processing)
    ) or 0
    failed_count = db.scalar(
        select(func.count(Document.id))
        .where(Document.knowledge_base_id == knowledge_base.id)
        .where(Document.status == ProcessingStatus.failed)
    ) or 0

    return KnowledgeBaseResponse(
        id=knowledge_base.id,
        name=knowledge_base.name,
        description=knowledge_base.description,
        created_at=knowledge_base.created_at,
        document_count=document_count,
        conversation_count=conversation_count,
        completed_document_count=completed_count,
        processing_document_count=processing_count,
        failed_document_count=failed_count,
        ready=completed_count > 0,
    )


@router.delete("/{knowledge_base_id}", response_model=ApiMessage)
def delete_knowledge_base(
    knowledge_base_id: UUID, user: User = Depends(get_current_user), db: Session = Depends(get_db)
) -> ApiMessage:
    knowledge_base = db.scalar(
        select(KnowledgeBase).where(KnowledgeBase.id == knowledge_base_id).where(KnowledgeBase.user_id == user.id)
    )
    if not knowledge_base:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Knowledge base not found")
    db.delete(knowledge_base)
    db.commit()
    return ApiMessage(message="Knowledge base deleted")
