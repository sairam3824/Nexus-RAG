import pytest


def test_settings_reject_default_secret_in_production(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("DATABASE_URL", "postgresql+psycopg://postgres:postgres@localhost:5432/multimodal_rag")
    monkeypatch.setenv("REDIS_URL", "redis://localhost:6379/0")
    monkeypatch.setenv("APP_ENV", "production")
    monkeypatch.setenv("APP_SECRET", "change-me")

    from app.core.config import Settings

    with pytest.raises(ValueError, match="APP_SECRET"):
        Settings()


def test_settings_require_s3_bucket_when_s3_enabled(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("DATABASE_URL", "postgresql+psycopg://postgres:postgres@localhost:5432/multimodal_rag")
    monkeypatch.setenv("REDIS_URL", "redis://localhost:6379/0")
    monkeypatch.setenv("APP_ENV", "development")
    monkeypatch.setenv("APP_SECRET", "test-secret")
    monkeypatch.setenv("STORAGE_BACKEND", "s3")
    monkeypatch.delenv("S3_BUCKET", raising=False)

    from app.core.config import Settings

    with pytest.raises(ValueError, match="S3_BUCKET"):
        Settings()
