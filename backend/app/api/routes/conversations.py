from uuid import UUID

from fastapi import APIRouter, Body, Depends, HTTPException, Query, Request, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.core.rate_limit import limiter
from app.db.session import get_db
from app.models.entities import KnowledgeBase, MessageSource, User
from app.schemas.conversations import (
    ChatRequest,
    ChatResponse,
    CitationResponse,
    ConversationCreateRequest,
    ConversationDetailResponse,
    ConversationListItem,
    MessageResponse,
)
from app.services.chat import ChatService

router = APIRouter()


@router.get("", response_model=list[ConversationListItem])
def list_conversations(
    knowledge_base_id: UUID | None = Query(default=None),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[ConversationListItem]:
    service = ChatService(db)
    return [ConversationListItem.model_validate(item) for item in service.list_conversations(user.id, knowledge_base_id)]


@router.post("", response_model=ConversationListItem)
def create_conversation(
    payload: ConversationCreateRequest = Body(...),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ConversationListItem:
    knowledge_base = db.scalar(
        select(KnowledgeBase).where(KnowledgeBase.id == payload.knowledge_base_id).where(KnowledgeBase.user_id == user.id)
    )
    if not knowledge_base:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Knowledge base not found")
    conversation = ChatService(db).ensure_conversation(user.id, payload.knowledge_base_id, payload.title)
    return ConversationListItem(
        id=conversation.id,
        knowledge_base_id=conversation.knowledge_base_id,
        knowledge_base_name=knowledge_base.name,
        title=conversation.title,
        created_at=conversation.created_at,
        last_message_at=conversation.last_message_at,
        message_count=0,
    )


@router.get("/{conversation_id}", response_model=ConversationDetailResponse)
def get_conversation(
    conversation_id: UUID, user: User = Depends(get_current_user), db: Session = Depends(get_db)
) -> ConversationDetailResponse:
    service = ChatService(db)
    result = service.get_conversation(user.id, conversation_id)
    if not result:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Conversation not found")
    conversation, messages = result
    serialized_messages = []
    for message in messages:
        citations = db.scalars(
            select(MessageSource).where(MessageSource.message_id == message.id).order_by(MessageSource.created_at.asc())
        ).all()
        serialized_messages.append(
            MessageResponse(
                id=message.id,
                role=message.role,
                content=message.content,
                model=message.model,
                created_at=message.created_at,
                citations=[CitationResponse.model_validate(citation, from_attributes=True) for citation in citations],
            )
        )
    return ConversationDetailResponse(
        id=conversation.id,
        knowledge_base_id=conversation.knowledge_base_id,
        knowledge_base_name=conversation.knowledge_base.name,
        title=conversation.title,
        created_at=conversation.created_at,
        last_message_at=conversation.last_message_at,
        message_count=len(serialized_messages),
        messages=serialized_messages,
    )


@router.post("/chat", response_model=ChatResponse)
@limiter.limit("30/minute")
def chat(
    request: Request,
    payload: ChatRequest = Body(...),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ChatResponse:
    del request
    service = ChatService(db)
    conversation, user_message, assistant_message, citations = service.chat(
        user_id=user.id,
        conversation_id=payload.conversation_id,
        knowledge_base_id=payload.knowledge_base_id,
        message_text=payload.message,
        top_k=payload.top_k,
    )
    return ChatResponse(
        conversation_id=conversation.id,
        user_message=MessageResponse(
            id=user_message.id,
            role=user_message.role,
            content=user_message.content,
            model=user_message.model,
            created_at=user_message.created_at,
            citations=[],
        ),
        assistant_message=MessageResponse(
            id=assistant_message.id,
            role=assistant_message.role,
            content=assistant_message.content,
            model=assistant_message.model,
            created_at=assistant_message.created_at,
            citations=[CitationResponse.model_validate(citation, from_attributes=True) for citation in citations],
        ),
        citations=[CitationResponse.model_validate(citation, from_attributes=True) for citation in citations],
    )
