from __future__ import annotations

from pathlib import Path

SUPPORTED_EXTENSIONS = {
    ".png": "image",
    ".jpg": "image",
    ".jpeg": "image",
    ".webp": "image",
    ".pdf": "document",
    ".txt": "document",
    ".md": "document",
    ".docx": "document",
    ".csv": "document",
    ".json": "document",
}


def get_source_type(file_name: str) -> str:
    return SUPPORTED_EXTENSIONS.get(Path(file_name).suffix.lower(), "unknown")


def is_supported(file_name: str) -> bool:
    return get_source_type(file_name) != "unknown"
