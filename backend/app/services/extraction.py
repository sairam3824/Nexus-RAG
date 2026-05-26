from __future__ import annotations

import base64
import csv
import json
from pathlib import Path
from typing import Any

import docx2txt
from pypdf import PdfReader

from app.core.config import settings
from app.services.openai_client import get_openai_client


class ExtractionResult(dict):
    text: str
    metadata: dict[str, Any]
    page_map: list[dict[str, Any]]


def normalize_text(text: str) -> str:
    lines = [line.strip() for line in text.replace("\r", "\n").split("\n")]
    collapsed = []
    blank_count = 0
    for line in lines:
        if not line:
            blank_count += 1
            if blank_count <= 1:
                collapsed.append("")
            continue
        blank_count = 0
        collapsed.append(" ".join(line.split()))
    return "\n".join(collapsed).strip()


def extract_from_file(path: Path, source_type: str) -> dict[str, Any]:
    suffix = path.suffix.lower()
    if suffix == ".pdf":
        return extract_pdf(path)
    if suffix in {".txt", ".md"}:
        text = normalize_text(path.read_text(encoding="utf-8", errors="ignore"))
        return {"text": text, "metadata": {"format": suffix[1:]}, "page_map": []}
    if suffix == ".json":
        parsed = json.loads(path.read_text(encoding="utf-8", errors="ignore"))
        text = normalize_text(json.dumps(parsed, indent=2, ensure_ascii=False))
        return {"text": text, "metadata": {"format": "json"}, "page_map": []}
    if suffix == ".csv":
        return extract_csv(path)
    if suffix == ".docx":
        text = normalize_text(docx2txt.process(str(path)))
        return {"text": text, "metadata": {"format": "docx"}, "page_map": []}
    if source_type == "image":
        return extract_image(path)
    raise ValueError(f"Unsupported file type: {suffix}")


def extract_pdf(path: Path) -> dict[str, Any]:
    reader = PdfReader(str(path))
    parts: list[str] = []
    page_map: list[dict[str, Any]] = []
    cursor = 0
    for page_index, page in enumerate(reader.pages, start=1):
        page_text = normalize_text(page.extract_text() or "")
        if page_text:
            parts.append(page_text)
            start = cursor
            cursor += len(page_text)
            page_map.append({"page": page_index, "start": start, "end": cursor})
    return {
        "text": "\n\n".join(parts),
        "metadata": {"page_count": len(reader.pages), "format": "pdf"},
        "page_map": page_map,
    }


def extract_csv(path: Path) -> dict[str, Any]:
    rows: list[str] = []
    with path.open("r", encoding="utf-8", errors="ignore") as handle:
        reader = csv.DictReader(handle)
        for row in reader:
            rows.append(", ".join(f"{key}: {value}" for key, value in row.items()))
    return {"text": normalize_text("\n".join(rows)), "metadata": {"format": "csv", "row_count": len(rows)}, "page_map": []}


def extract_image(path: Path) -> dict[str, Any]:
    client = get_openai_client()
    encoded = base64.b64encode(path.read_bytes()).decode("utf-8")
    media_type = {
        ".png": "image/png",
        ".webp": "image/webp",
    }.get(path.suffix.lower(), "image/jpeg")
    prompt = (
        "Extract any visible text exactly when possible. Then provide a short semantic description. "
        "Respond as JSON with keys: ocr_text, caption, tags."
    )
    response = client.responses.create(
        model=settings.openai_vision_model,
        input=[
            {
                "role": "user",
                "content": [
                    {"type": "input_text", "text": prompt},
                    {"type": "input_image", "image_url": f"data:{media_type};base64,{encoded}"},
                ],
            }
        ],
    )
    raw_text = response.output_text.strip()
    if raw_text.startswith("```"):
        raw_text = raw_text.strip("`")
        raw_text = raw_text.replace("json\n", "", 1)
    parsed = json.loads(raw_text)
    text = normalize_text(f"OCR Text:\n{parsed.get('ocr_text', '')}\n\nImage Summary:\n{parsed.get('caption', '')}")
    metadata = {"format": "image", "caption": parsed.get("caption"), "tags": parsed.get("tags", [])}
    return {"text": text, "metadata": metadata, "page_map": []}
