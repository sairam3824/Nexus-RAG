from __future__ import annotations

import hashlib
import os
import tempfile
import uuid
from pathlib import Path
from typing import Protocol

import boto3
from slugify import slugify

from app.core.config import settings


class StorageBackend(Protocol):
    def save_bytes(self, file_name: str, content: bytes) -> tuple[str, str]: ...

    def resolve_path(self, storage_key: str) -> Path: ...

    def delete(self, storage_key: str) -> None: ...


class LocalStorage:
    def __init__(self) -> None:
        self.base_path = settings.storage_path

    def save_bytes(self, file_name: str, content: bytes) -> tuple[str, str]:
        checksum = hashlib.sha256(content).hexdigest()
        suffix = Path(file_name).suffix.lower()
        stem = slugify(Path(file_name).stem)[:48] or "upload"
        relative_key = f"{checksum[:12]}/{uuid.uuid4().hex}-{stem}{suffix}"
        target = self.base_path / relative_key
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_bytes(content)
        return relative_key, checksum

    def resolve_path(self, storage_key: str) -> Path:
        return self.base_path / storage_key

    def delete(self, storage_key: str) -> None:
        path = self.resolve_path(storage_key)
        if path.exists():
            path.unlink()


class S3Storage:
    def __init__(self) -> None:
        self.bucket = settings.s3_bucket
        self.client = boto3.client(
            "s3",
            region_name=settings.s3_region or None,
            aws_access_key_id=settings.s3_access_key_id or None,
            aws_secret_access_key=settings.s3_secret_access_key or None,
            endpoint_url=settings.s3_endpoint_url or None,
        )

    def save_bytes(self, file_name: str, content: bytes) -> tuple[str, str]:
        checksum = hashlib.sha256(content).hexdigest()
        suffix = Path(file_name).suffix.lower()
        stem = slugify(Path(file_name).stem)[:48] or "upload"
        key = f"{checksum[:12]}/{uuid.uuid4().hex}-{stem}{suffix}"
        self.client.put_object(Bucket=self.bucket, Key=key, Body=content)
        return key, checksum

    def resolve_path(self, storage_key: str) -> Path:
        suffix = Path(storage_key).suffix or ".bin"
        fd, temp_path = tempfile.mkstemp(prefix="mmrag-", suffix=suffix)
        with os.fdopen(fd, "wb") as handle:
            self.client.download_fileobj(self.bucket, storage_key, handle)
        return Path(temp_path)

    def delete(self, storage_key: str) -> None:
        self.client.delete_object(Bucket=self.bucket, Key=storage_key)


def get_storage() -> StorageBackend:
    if settings.storage_backend == "s3":
        return S3Storage()
    return LocalStorage()
