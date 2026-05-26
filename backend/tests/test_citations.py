from app.services.citations import build_snippet


def test_build_snippet_truncates_cleanly() -> None:
    snippet = build_snippet("word " * 100, max_chars=80)
    assert snippet.endswith("...")
    assert len(snippet) <= 80
