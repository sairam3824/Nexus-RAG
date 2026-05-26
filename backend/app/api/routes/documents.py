import hashlib
from pathlib import Path
from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, File, Form, HTTPException, Query, Request, UploadFile, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.core.rate_limit import limiter
from app.db.session import get_db
from app.models.entities import AuditEventType, Document, DocumentChunk, DocumentProcessingJob, KnowledgeBase, ProcessingStatus, User
from app.schemas.common import ApiMessage
from app.schemas.documents import DocumentChunkResponse, DocumentDetailResponse, DocumentListItem, UploadResponse
from app.services.audit import AuditService
from app.services.storage import get_storage
from app.tasks.document_tasks import enqueue_document_processing
from app.utils.filetypes import get_source_type, is_supported
from app.core.config import settings

router = APIRouter()


@router.get("", response_model=list[DocumentListItem])
def list_documents(
    knowledge_base_id: UUID | None = Query(default=None),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[DocumentListItem]:
    stmt = (
        select(Document, KnowledgeBase)
        .join(KnowledgeBase, KnowledgeBase.id == Document.knowledge_base_id)
        .where(Document.user_id == user.id)
        .order_by(Document.created_at.desc())
    )
    if knowledge_base_id:
        stmt = stmt.where(Document.knowledge_base_id == knowledge_base_id)
    documents = db.execute(stmt).all()
    return [
        DocumentListItem(
            id=document.id,
            knowledge_base_id=document.knowledge_base_id,
            knowledge_base_name=knowledge_base.name,
            file_name=document.file_name,
            mime_type=document.mime_type,
            source_type=document.source_type,
            status=document.status,
            page_count=document.page_count,
            chunk_count=document.chunk_count,
            created_at=document.created_at,
            updated_at=document.updated_at,
            error_message=document.error_message,
        )
        for document, knowledge_base in documents
    ]


@router.post("/upload", response_model=UploadResponse)
@limiter.limit("10/minute")
async def upload_document(
    request: Request,
    file: Annotated[UploadFile, File(...)],
    knowledge_base_id: Annotated[UUID, Form(...)],
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> UploadResponse:
    del request
    if not is_supported(file.filename or ""):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Unsupported file type")
    knowledge_base = db.scalar(
        select(KnowledgeBase).where(KnowledgeBase.id == knowledge_base_id).where(KnowledgeBase.user_id == user.id)
    )
    if not knowledge_base:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Knowledge base not found")

    content = await file.read()
    if not content:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Uploaded file is empty")

    max_bytes = 1024 * 1024 * settings.max_upload_mb
    if len(content) > max_bytes:
        raise HTTPException(status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE, detail="File exceeds size limit")

    source_type = get_source_type(file.filename or "")
    checksum = hashlib.sha256(content).hexdigest()
    existing = db.scalar(
        select(Document)
        .where(Document.user_id == user.id)
        .where(Document.knowledge_base_id == knowledge_base.id)
        .where(Document.checksum == checksum)
        .where(Document.status != ProcessingStatus.deleted)
    )
    if existing:
        existing_job = db.scalar(
            select(DocumentProcessingJob)
            .where(DocumentProcessingJob.document_id == existing.id)
            .order_by(DocumentProcessingJob.created_at.desc())
        )
        return UploadResponse(
            document=DocumentListItem(
                id=existing.id,
                knowledge_base_id=existing.knowledge_base_id,
                knowledge_base_name=knowledge_base.name,
                file_name=existing.file_name,
                mime_type=existing.mime_type,
                source_type=existing.source_type,
                status=existing.status,
                page_count=existing.page_count,
                chunk_count=existing.chunk_count,
                created_at=existing.created_at,
                updated_at=existing.updated_at,
                error_message=existing.error_message,
            ),
            job_id=existing_job.id if existing_job else UUID(int=0),
            duplicate=True,
        )
    storage = get_storage()
    storage_key, checksum = storage.save_bytes(file.filename or "upload", content)

    document = Document(
        user_id=user.id,
        knowledge_base_id=knowledge_base.id,
        file_name=file.filename or Path(storage_key).name,
        mime_type=file.content_type or "application/octet-stream",
        source_type=source_type,
        storage_key=storage_key,
        size_bytes=len(content),
        checksum=checksum,
        status=ProcessingStatus.queued,
    )
    db.add(document)
    db.commit()
    db.refresh(document)

    job = DocumentProcessingJob(document_id=document.id, status=ProcessingStatus.queued)
    db.add(job)
    db.commit()
    db.refresh(job)

    AuditService(db).log(
        user_id=user.id,
        document_id=document.id,
        event_type=AuditEventType.upload_created,
        payload={"file_name": document.file_name, "source_type": source_type, "knowledge_base_name": knowledge_base.name},
    )
    enqueue_document_processing(str(document.id))
    return UploadResponse(
        document=DocumentListItem(
            id=document.id,
            knowledge_base_id=document.knowledge_base_id,
            knowledge_base_name=knowledge_base.name,
            file_name=document.file_name,
            mime_type=document.mime_type,
            source_type=document.source_type,
            status=document.status,
            page_count=document.page_count,
            chunk_count=document.chunk_count,
            created_at=document.created_at,
            updated_at=document.updated_at,
            error_message=document.error_message,
        ),
        job_id=job.id,
    )


@router.get("/{document_id}", response_model=DocumentDetailResponse)
def get_document(document_id: UUID, user: User = Depends(get_current_user), db: Session = Depends(get_db)) -> DocumentDetailResponse:
    document = db.scalar(
        select(Document).where(Document.id == document_id).where(Document.user_id == user.id)
    )
    if not document:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Document not found")
    knowledge_base = db.scalar(select(KnowledgeBase).where(KnowledgeBase.id == document.knowledge_base_id))
    chunks = db.scalars(
        select(DocumentChunk).where(DocumentChunk.document_id == document.id).order_by(DocumentChunk.chunk_index.asc())
    ).all()
    return DocumentDetailResponse(
        id=document.id,
        knowledge_base_id=document.knowledge_base_id,
        knowledge_base_name=knowledge_base.name if knowledge_base else "Unknown",
        file_name=document.file_name,
        mime_type=document.mime_type,
        source_type=document.source_type,
        status=document.status,
        page_count=document.page_count,
        chunk_count=document.chunk_count,
        created_at=document.created_at,
        updated_at=document.updated_at,
        error_message=document.error_message,
        checksum=document.checksum,
        size_bytes=document.size_bytes,
        extracted_text=document.extracted_text,
        metadata_json=document.metadata_json,
        chunks=[DocumentChunkResponse.model_validate(chunk, from_attributes=True) for chunk in chunks],
    )


@router.post("/{document_id}/reprocess", response_model=ApiMessage)
def reprocess_document(document_id: UUID, user: User = Depends(get_current_user), db: Session = Depends(get_db)) -> ApiMessage:
    document = db.scalar(select(Document).where(Document.id == document_id).where(Document.user_id == user.id))
    if not document:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Document not found")
    document.status = ProcessingStatus.queued
    document.error_message = None
    job = DocumentProcessingJob(document_id=document.id, status=ProcessingStatus.queued)
    db.add(job)
    db.add(document)
    db.commit()
    AuditService(db).log(
        user_id=user.id,
        document_id=document.id,
        event_type=AuditEventType.upload_reprocessed,
        payload={"document_id": str(document.id)},
    )
    enqueue_document_processing(str(document.id))
    return ApiMessage(message="Reprocessing started")


@router.delete("/{document_id}", response_model=ApiMessage)
def delete_document(document_id: UUID, user: User = Depends(get_current_user), db: Session = Depends(get_db)) -> ApiMessage:
    document = db.scalar(select(Document).where(Document.id == document_id).where(Document.user_id == user.id))
    if not document:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Document not found")

    get_storage().delete(document.storage_key)
    AuditService(db).log(
        user_id=user.id,
        document_id=document.id,
        event_type=AuditEventType.upload_deleted,
        payload={"file_name": document.file_name},
    )
    db.delete(document)
    db.commit()
    return ApiMessage(message="Document deleted")
