from __future__ import annotations

from datetime import UTC, datetime
from time import perf_counter

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.config import settings
from app.models.entities import AuditEventType, Conversation, KnowledgeBase, Message, MessageRole, MessageSource
from app.services.audit import AuditService
from app.services.citations import build_snippet
from app.services.openai_client import get_openai_client
from app.services.retrieval import RetrievalService


class ChatService:
    def __init__(self, db: Session) -> None:
        self.db = db
        self.audit = AuditService(db)
        self.retrieval = RetrievalService(db)

    def ensure_conversation(self, user_id, knowledge_base_id, title: str) -> Conversation:
        conversation = Conversation(
            user_id=user_id,
            knowledge_base_id=knowledge_base_id,
            title=title,
            last_message_at=datetime.now(UTC),
        )
        self.db.add(conversation)
        self.db.commit()
        self.db.refresh(conversation)
        self.audit.log(user_id=user_id, conversation_id=conversation.id, event_type=AuditEventType.conversation_created)
        return conversation

    def list_conversations(self, user_id, knowledge_base_id=None) -> list[dict]:
        stmt = (
            select(Conversation, KnowledgeBase, func.count(Message.id))
            .join(KnowledgeBase, KnowledgeBase.id == Conversation.knowledge_base_id)
            .outerjoin(Message, Message.conversation_id == Conversation.id)
            .where(Conversation.user_id == user_id)
            .group_by(Conversation.id, KnowledgeBase.id)
            .order_by(Conversation.last_message_at.desc())
        )
        if knowledge_base_id:
            stmt = stmt.where(Conversation.knowledge_base_id == knowledge_base_id)
        rows = self.db.execute(stmt).all()
        return [
            {
                "id": conv.id,
                "knowledge_base_id": conv.knowledge_base_id,
                "knowledge_base_name": knowledge_base.name,
                "title": conv.title,
                "created_at": conv.created_at,
                "last_message_at": conv.last_message_at,
                "message_count": count,
            }
            for conv, knowledge_base, count in rows
        ]

    def get_conversation(self, user_id, conversation_id):
        conversation = self.db.scalar(
            select(Conversation).where(Conversation.user_id == user_id).where(Conversation.id == conversation_id)
        )
        if not conversation:
            return None
        messages = self.db.scalars(
            select(Message).where(Message.conversation_id == conversation.id).order_by(Message.created_at.asc())
        ).all()
        return conversation, messages

    def chat(self, *, user_id, conversation_id, knowledge_base_id, message_text: str, top_k: int | None = None):
        conversation = None
        if conversation_id:
            conversation = self.db.scalar(
                select(Conversation).where(Conversation.id == conversation_id).where(Conversation.user_id == user_id)
            )
        if conversation is None:
            if knowledge_base_id is None:
                raise ValueError("knowledge_base_id is required for a new conversation")
            conversation = self.ensure_conversation(
                user_id,
                knowledge_base_id=knowledge_base_id,
                title=message_text[:48].strip().rstrip("?.!") or "New chat",
            )
        effective_knowledge_base_id = conversation.knowledge_base_id

        user_message = Message(conversation_id=conversation.id, role=MessageRole.user, content=message_text)
        self.db.add(user_message)
        self.db.commit()
        self.db.refresh(user_message)

        history_messages = self.db.scalars(
            select(Message)
            .where(Message.conversation_id == conversation.id)
            .order_by(Message.created_at.desc())
            .limit(6)
        ).all()
        history_messages.reverse()

        started = perf_counter()
        retrievals = self.retrieval.retrieve(
            user_id=user_id,
            knowledge_base_id=effective_knowledge_base_id,
            query=message_text,
            top_k=top_k,
        )
        retrieval_ms = int((perf_counter() - started) * 1000)

        context_blocks = []
        for idx, (chunk, document, distance) in enumerate(retrievals, start=1):
            context_blocks.append(
                f"[{idx}] File: {document.file_name} | Page: {chunk.page_number or 'n/a'} | Score: {1 - distance:.4f}\n{chunk.content}"
            )

        history_text = "\n".join(f"{item.role.value}: {item.content}" for item in history_messages[:-1])
        context_text = "\n\n".join(context_blocks) if context_blocks else "No indexed context available."
        prompt = (
            "You are a grounded enterprise RAG assistant. Answer using only the provided context when possible. "
            "If the context is insufficient, say what is missing. Keep answers concise but useful. "
            "Reference sources by bracket number like [1], [2].\n\n"
            f"Conversation history:\n{history_text or 'No prior messages.'}\n\n"
            f"User question:\n{message_text}\n\n"
            f"Context:\n{context_text}"
        )
        client = get_openai_client()
        response = client.responses.create(model=settings.openai_chat_model, input=prompt)
        answer = response.output_text.strip()

        assistant_message = Message(
            conversation_id=conversation.id,
            role=MessageRole.assistant,
            content=answer,
            model=settings.openai_chat_model,
            retrieval_ms=retrieval_ms,
            prompt_tokens=getattr(response.usage, "input_tokens", None) if getattr(response, "usage", None) else None,
            completion_tokens=getattr(response.usage, "output_tokens", None) if getattr(response, "usage", None) else None,
        )
        self.db.add(assistant_message)
        self.db.commit()
        self.db.refresh(assistant_message)

        citations = []
        for chunk, document, distance in retrievals:
            citation = MessageSource(
                message_id=assistant_message.id,
                document_id=document.id,
                chunk_id=chunk.id,
                document_name=document.file_name,
                snippet=build_snippet(chunk.content),
                score=f"{1 - distance:.3f}",
                page_number=chunk.page_number,
            )
            self.db.add(citation)
            citations.append(citation)
        conversation.last_message_at = datetime.now(UTC)
        self.db.add(conversation)
        self.db.commit()

        self.audit.log(
            user_id=user_id,
            conversation_id=conversation.id,
            event_type=AuditEventType.message_created,
            payload={"message_id": str(assistant_message.id), "citations": len(citations)},
        )

        return conversation, user_message, assistant_message, citations
