from __future__ import annotations

from datetime import UTC, datetime
from pathlib import Path

from sqlalchemy import delete, select
from sqlalchemy.orm import Session

from app.models.entities import Document, DocumentChunk, DocumentProcessingJob, ProcessingStatus
from app.services.chunking import SemanticChunker
from app.services.embeddings import embed_texts
from app.services.extraction import extract_from_file, normalize_text
from app.services.storage import LocalStorage, get_storage


class IngestionService:
    def __init__(self, db: Session) -> None:
        self.db = db
        self.storage = get_storage()
        self.chunker = SemanticChunker()

    def process_document(self, document_id) -> None:
        document = self.db.scalar(select(Document).where(Document.id == document_id))
        if not document:
            raise ValueError("Document not found")

        job = self.db.scalar(
            select(DocumentProcessingJob)
            .where(DocumentProcessingJob.document_id == document.id)
            .order_by(DocumentProcessingJob.created_at.desc())
        )
        if not job:
            job = DocumentProcessingJob(document_id=document.id, status=ProcessingStatus.processing)
            self.db.add(job)
        document.status = ProcessingStatus.processing
        document.error_message = None
        job.status = ProcessingStatus.processing
        job.started_at = datetime.now(UTC)
        job.attempts = (job.attempts or 0) + 1
        self.db.commit()

        path: Path | None = None
        try:
            path = self.storage.resolve_path(document.storage_key)
            extracted = extract_from_file(path, document.source_type)
            normalized = normalize_text(extracted["text"])
            chunks = self.chunker.chunk(normalized, extracted.get("page_map"))
            embeddings = embed_texts([chunk.content for chunk in chunks])

            self.db.execute(delete(DocumentChunk).where(DocumentChunk.document_id == document.id))
            self.db.flush()
            for chunk, embedding in zip(chunks, embeddings, strict=False):
                self.db.add(
                    DocumentChunk(
                        document_id=document.id,
                        user_id=document.user_id,
                        chunk_index=chunk.chunk_index,
                        page_number=chunk.page_number,
                        char_count=chunk.char_count,
                        token_count=chunk.token_count,
                        content=chunk.content,
                        metadata_json=chunk.metadata,
                        embedding=embedding,
                    )
                )
            document.extracted_text = normalized
            document.page_count = extracted.get("metadata", {}).get("page_count", 1 if normalized else 0)
            document.chunk_count = len(chunks)
            document.metadata_json = extracted.get("metadata", {})
            document.status = ProcessingStatus.completed
            job.status = ProcessingStatus.completed
            job.finished_at = datetime.now(UTC)
            self.db.commit()
        except Exception as exc:
            document.status = ProcessingStatus.failed
            document.error_message = str(exc)
            job.status = ProcessingStatus.failed
            job.error_message = str(exc)
            job.finished_at = datetime.now(UTC)
            self.db.commit()
            raise
        finally:
            if path and path.exists() and not isinstance(self.storage, LocalStorage):
                path.unlink(missing_ok=True)
