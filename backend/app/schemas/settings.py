from pydantic import BaseModel


class AppSettingsResponse(BaseModel):
    chat_model: str
    embedding_model: str
    vision_model: str
    default_top_k: int
    max_upload_mb: int
    storage_backend: str
