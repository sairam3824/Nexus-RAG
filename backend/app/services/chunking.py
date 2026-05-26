from __future__ import annotations

from dataclasses import dataclass

from app.core.config import settings


@dataclass
class ChunkedSection:
    chunk_index: int
    content: str
    page_number: int | None
    char_count: int
    token_count: int
    metadata: dict


class SemanticChunker:
    def __init__(self, chunk_size: int | None = None, overlap: int | None = None) -> None:
        self.chunk_size = chunk_size or settings.chunk_size
        self.overlap = overlap or settings.chunk_overlap

    def chunk(self, text: str, page_map: list[dict] | None = None) -> list[ChunkedSection]:
        cleaned = "\n\n".join(part.strip() for part in text.split("\n\n") if part.strip())
        if not cleaned:
            return []

        chunks: list[ChunkedSection] = []
        cursor = 0
        index = 0
        while cursor < len(cleaned):
            end = min(len(cleaned), cursor + self.chunk_size)
            if end < len(cleaned):
                split = cleaned.rfind(" ", cursor, end)
                if split > cursor + 400:
                    end = split
            snippet = cleaned[cursor:end].strip()
            if snippet:
                page_number = self._resolve_page(cursor, page_map)
                chunks.append(
                    ChunkedSection(
                        chunk_index=index,
                        content=snippet,
                        page_number=page_number,
                        char_count=len(snippet),
                        token_count=max(1, len(snippet) // 4),
                        metadata={"start": cursor, "end": end},
                    )
                )
                index += 1
            cursor = max(end - self.overlap, cursor + 1)
        return chunks

    @staticmethod
    def _resolve_page(position: int, page_map: list[dict] | None) -> int | None:
        if not page_map:
            return None
        for item in page_map:
            if item["start"] <= position <= item["end"]:
                return item["page"]
        return page_map[-1]["page"]
