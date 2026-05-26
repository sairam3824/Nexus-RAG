from __future__ import annotations

from datetime import datetime
from uuid import UUID

from pydantic import BaseModel, Field


class KnowledgeBaseCreateRequest(BaseModel):
    name: str = Field(min_length=2, max_length=120)
    description: str | None = Field(default=None, max_length=500)


class KnowledgeBaseUpdateRequest(BaseModel):
    name: str = Field(min_length=2, max_length=120)
    description: str | None = Field(default=None, max_length=500)


class KnowledgeBaseResponse(BaseModel):
    id: UUID
    name: str
    description: str | None
    created_at: datetime
    document_count: int = 0
    conversation_count: int = 0
    completed_document_count: int = 0
    processing_document_count: int = 0
    failed_document_count: int = 0
    ready: bool = False
