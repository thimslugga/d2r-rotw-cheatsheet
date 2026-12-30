#!/usr/bin/env python3
"""Write the text that players read to Markdown files, so Vale can check it.

The text is in data/curated.json and in the HTML strings of web/app/. Each JSON entry and each
script gets one file, named after it.
"""

from __future__ import annotations

import argparse
import html
from pathlib import Path
import re
import sys
from typing import TYPE_CHECKING

from gamedata import read_json, ROOT

if TYPE_CHECKING:
    from collections.abc import Iterator, Sequence

# Entries without sentences: links, names and numbers.
NOT_PROSE = {
    "credits",
    "links",
    "runeChestAct",
    "season",
    "skillerTiers",
    "topRunewords",
}
# Messages quoted from the game, which are not ours to edit.
QUOTED = "cloneMessages"
# Shorter texts are names and table cells.
MIN_WORDS = 5
PARAGRAPH = re.compile(r"<(p|li)\b[^>]*>(.*?)</\1>", re.DOTALL)
TAG = re.compile(r"<[^>]+>")
# A value filled in by the script. One level of nested braces is enough for this code.
VALUE = re.compile(r"\$\{(?:[^{}]|\{[^{}]*\})*\}")


def strings(value: object) -> Iterator[str]:
    """Yield every text inside a JSON value."""
    if isinstance(value, str):
        yield value
    elif isinstance(value, dict):
        yield from (t for key, item in value.items() if key != QUOTED for t in strings(item))
    elif isinstance(value, list):
        yield from (text for item in value for text in strings(item))


def paragraphs(script: str) -> Iterator[str]:
    """Yield the paragraphs and list items in a script's HTML, with 7 for each filled-in value."""
    for match in PARAGRAPH.finditer(VALUE.sub("7", script)):
        yield html.unescape(TAG.sub("", match[2])).replace("\\'", "'")


def is_prose(text: str) -> bool:
    """Tell sentences from names, addresses and table cells."""
    return len(text.split()) >= MIN_WORDS and "://" not in text


def collect() -> dict[str, list[str]]:
    """Return the prose by file name, without repeats."""
    curated = read_json(ROOT / "data" / "curated.json")
    found = {
        f"curated-{key}.md": strings(value)
        for key, value in curated.items()
        if key not in NOT_PROSE
    }
    for path in sorted((ROOT / "web" / "app").rglob("*.js")):
        found[f"{path.stem}.js.md"] = paragraphs(path.read_text(encoding="utf-8"))
    prose = {
        name: [t for t in dict.fromkeys(texts) if is_prose(t)] for name, texts in found.items()
    }
    return {name: texts for name, texts in prose.items() if texts}


def main(argv: Sequence[str] | None = None) -> int:
    """Run the command line and return the exit status."""
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "folder", type=Path, help="folder for the Markdown files; created if missing"
    )
    folder: Path = parser.parse_args(argv).folder
    folder.mkdir(parents=True, exist_ok=True)
    for old in folder.glob("*.md"):
        old.unlink()
    for name, texts in collect().items():
        (folder / name).write_text("\n\n".join(texts) + "\n", encoding="utf-8")
    return 0


if __name__ == "__main__":
    sys.exit(main())
