from __future__ import annotations

from collections import Counter

from sqlalchemy import Select, select
from sqlalchemy.orm import Session

from app.core.config import settings
from app.models.entities import Document, DocumentChunk, ProcessingStatus
from app.services.embeddings import embed_query


class RetrievalService:
    def __init__(self, db: Session) -> None:
        self.db = db

    def retrieve(
        self, *, user_id, knowledge_base_id, query: str, top_k: int | None = None
    ) -> list[tuple[DocumentChunk, Document, float]]:
        vector = embed_query(query)
        limit = top_k or settings.default_top_k
        candidate_limit = max(limit * 3, limit)
        stmt: Select = (
            select(DocumentChunk, Document, DocumentChunk.embedding.cosine_distance(vector).label("distance"))
            .join(Document, Document.id == DocumentChunk.document_id)
            .where(DocumentChunk.user_id == user_id)
            .where(Document.knowledge_base_id == knowledge_base_id)
            .where(Document.status == ProcessingStatus.completed)
            .where(DocumentChunk.embedding.is_not(None))
            .order_by(DocumentChunk.embedding.cosine_distance(vector))
            .limit(candidate_limit)
        )
        rows = self.db.execute(stmt).all()
        reranked = sorted(
            ((chunk, document, float(distance), self._keyword_overlap_score(query, chunk.content)) for chunk, document, distance in rows),
            key=lambda item: (item[3], -item[2]),
            reverse=True,
        )
        return [(chunk, document, distance) for chunk, document, distance, _ in reranked[:limit]]

    def _keyword_overlap_score(self, query: str, content: str) -> float:
        query_terms = [term for term in query.lower().split() if len(term) > 2]
        if not query_terms:
            return 0.0
        content_terms = Counter(content.lower().split())
        overlap = sum(min(content_terms.get(term, 0), 2) for term in query_terms)
        return overlap / len(query_terms)
