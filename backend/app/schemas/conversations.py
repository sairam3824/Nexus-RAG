from __future__ import annotations

from datetime import datetime
from uuid import UUID

from pydantic import BaseModel, Field

from app.models.entities import MessageRole


class CitationResponse(BaseModel):
    id: UUID
    document_id: UUID
    chunk_id: UUID
    document_name: str
    snippet: str
    score: str
    page_number: int | None


class MessageResponse(BaseModel):
    id: UUID
    role: MessageRole
    content: str
    model: str | None
    created_at: datetime
    citations: list[CitationResponse] = Field(default_factory=list)


class ConversationListItem(BaseModel):
    id: UUID
    knowledge_base_id: UUID
    knowledge_base_name: str
    title: str
    created_at: datetime
    last_message_at: datetime
    message_count: int


class ConversationDetailResponse(ConversationListItem):
    messages: list[MessageResponse]


class ConversationCreateRequest(BaseModel):
    knowledge_base_id: UUID
    title: str = Field(default="New conversation", min_length=2, max_length=120)


class ChatRequest(BaseModel):
    conversation_id: UUID | None = None
    knowledge_base_id: UUID | None = None
    message: str = Field(min_length=2, max_length=8000)
    top_k: int | None = Field(default=None, ge=1, le=12)


class ChatResponse(BaseModel):
    conversation_id: UUID
    user_message: MessageResponse
    assistant_message: MessageResponse
    citations: list[CitationResponse]
