from __future__ import annotations

from celery import Celery
from sqlalchemy.orm import Session

from app.core.config import settings
from app.db.session import SessionLocal
from app.services.ingestion import IngestionService

celery_app = Celery("multimodal-rag", broker=settings.redis_url, backend=settings.redis_url)
celery_app.conf.task_routes = {"process_document": {"queue": "documents"}}
celery_app.conf.task_default_queue = "documents"
celery_app.conf.broker_connection_retry_on_startup = True
celery_app.conf.task_acks_late = True
celery_app.conf.worker_prefetch_multiplier = 1
celery_app.conf.task_time_limit = 60 * 10
celery_app.conf.task_soft_time_limit = 60 * 8


@celery_app.task(
    name="process_document",
    bind=True,
    autoretry_for=(Exception,),
    retry_backoff=True,
    retry_backoff_max=120,
    retry_jitter=True,
    retry_kwargs={"max_retries": 3},
)
def process_document(self, document_id: str) -> None:
    db: Session = SessionLocal()
    try:
        IngestionService(db).process_document(document_id)
    finally:
        db.close()
