from __future__ import annotations

from functools import lru_cache
from pathlib import Path

from pydantic import Field, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    app_env: str = Field(default="development", alias="APP_ENV")
    app_name: str = "Multimodal RAG SaaS API"
    app_secret: str = Field(default="change-me", alias="APP_SECRET")
    database_url: str = Field(alias="DATABASE_URL")
    redis_url: str = Field(alias="REDIS_URL")
    openai_api_key: str = Field(default="", alias="OPENAI_API_KEY")
    openai_chat_model: str = Field(default="gpt-4.1", alias="OPENAI_CHAT_MODEL")
    openai_vision_model: str = Field(default="gpt-4.1-mini", alias="OPENAI_VISION_MODEL")
    openai_embedding_model: str = Field(default="text-embedding-3-small", alias="OPENAI_EMBEDDING_MODEL")
    default_top_k: int = Field(default=6, alias="DEFAULT_TOP_K")
    max_upload_mb: int = Field(default=25, alias="MAX_UPLOAD_MB")
    storage_backend: str = Field(default="local", alias="STORAGE_BACKEND")
    local_storage_path: str = Field(default="./data/uploads", alias="LOCAL_STORAGE_PATH")
    s3_bucket: str = Field(default="", alias="S3_BUCKET")
    s3_region: str = Field(default="", alias="S3_REGION")
    s3_access_key_id: str = Field(default="", alias="S3_ACCESS_KEY_ID")
    s3_secret_access_key: str = Field(default="", alias="S3_SECRET_ACCESS_KEY")
    s3_endpoint_url: str = Field(default="", alias="S3_ENDPOINT_URL")
    web_origin: str = Field(default="http://localhost:3000", alias="WEB_ORIGIN")
    access_token_expire_minutes: int = 60 * 24 * 7
    chunk_size: int = 1200
    chunk_overlap: int = 180

    @model_validator(mode="after")
    def validate_runtime_settings(self) -> "Settings":
        if self.app_env.lower() == "production" and self.app_secret in {"change-me", "replace-with-a-long-random-secret"}:
            raise ValueError("APP_SECRET must be set to a strong unique value in production")
        if self.storage_backend == "s3" and not self.s3_bucket:
            raise ValueError("S3_BUCKET is required when STORAGE_BACKEND=s3")
        return self

    @property
    def storage_path(self) -> Path:
        path = Path(self.local_storage_path)
        path.mkdir(parents=True, exist_ok=True)
        return path


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    return Settings()


settings = get_settings()
