from app.services.chunking import SemanticChunker


def test_chunking_produces_multiple_sections() -> None:
    text = " ".join(["enterprise retrieval systems need resilient chunking"] * 120)
    chunker = SemanticChunker(chunk_size=300, overlap=50)
    chunks = chunker.chunk(text)
    assert len(chunks) > 2
    assert chunks[0].chunk_index == 0
    assert chunks[1].char_count > 0
