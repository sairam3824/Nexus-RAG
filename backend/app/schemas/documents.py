from __future__ import annotations

from datetime import datetime
from uuid import UUID

from pydantic import BaseModel

from app.models.entities import ProcessingStatus


class DocumentListItem(BaseModel):
    id: UUID
    knowledge_base_id: UUID
    knowledge_base_name: str
    file_name: str
    mime_type: str
    source_type: str
    status: ProcessingStatus
    page_count: int
    chunk_count: int
    created_at: datetime
    updated_at: datetime
    error_message: str | None = None


class DocumentChunkResponse(BaseModel):
    id: UUID
    chunk_index: int
    page_number: int | None
    char_count: int
    token_count: int
    content: str


class DocumentDetailResponse(DocumentListItem):
    checksum: str
    size_bytes: int
    extracted_text: str | None = None
    metadata_json: dict | None = None
    chunks: list[DocumentChunkResponse]


class UploadResponse(BaseModel):
    document: DocumentListItem
    job_id: UUID
    duplicate: bool = False


class DashboardSummaryResponse(BaseModel):
    total_knowledge_bases: int
    total_documents: int
    total_chunks: int
    processing_documents: int
    total_conversations: int
    recent_uploads: list[DocumentListItem]
    status_breakdown: list[dict]
