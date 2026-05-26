from fastapi import APIRouter, Depends

from app.api.deps import get_current_user
from app.core.config import settings
from app.models.entities import User
from app.schemas.settings import AppSettingsResponse

router = APIRouter()


@router.get("/app", response_model=AppSettingsResponse)
def app_settings(_: User = Depends(get_current_user)) -> AppSettingsResponse:
    return AppSettingsResponse(
        chat_model=settings.openai_chat_model,
        embedding_model=settings.openai_embedding_model,
        vision_model=settings.openai_vision_model,
        default_top_k=settings.default_top_k,
        max_upload_mb=settings.max_upload_mb,
        storage_backend=settings.storage_backend,
    )
