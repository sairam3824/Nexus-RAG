from __future__ import annotations

from app.worker import celery_app


def enqueue_document_processing(document_id: str) -> None:
    celery_app.send_task("process_document", args=[document_id])
