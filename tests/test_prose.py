"""Checks on the text that is collected for the prose linter."""

from __future__ import annotations

from prose import collect, paragraphs, strings


def test_text_comes_out_without_markup_and_values() -> None:
    script = "x = `<p class=\"dim\">Level ${a ? `${b}` : '-'} of <b>Baal\\'s</b> &amp; more.</p>`;"
    assert list(paragraphs(script)) == ["Level 7 of Baal's & more."]


def test_messages_quoted_from_the_game_are_left_out() -> None:
    assert list(strings({"cloneMessages": ["theirs"], "b": [["ours"], 3, None]})) == ["ours"]


def test_the_page_and_the_curated_text_are_covered() -> None:
    prose = collect()
    assert any("Kill Blood Raven" in text for text in prose["curated-quests.md"])
    assert any("Crafted item level" in text for text in prose["cube.js.md"])
    assert "curated-links.md" not in prose
