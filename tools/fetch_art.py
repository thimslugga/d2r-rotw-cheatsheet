#!/usr/bin/env python3
"""Download the item pictures named in data/art.json that web/assets/items/ does not have yet.

Run by hand with `just fetch-art`; the results are committed. To add an item, add its name and
its picture to data/art.json first. The start of a picture's name says where it comes from:

- "hd-weapon-axe-axe" is /images/items/hd/weapon/axe/axe.png on d2r.org. A part such as
  "tint-cgrn" after "hd" is the color the game gives a unique or set item.
- "quest-a1q1" is /images/quests/a1q1.png on d2r.org.
- "shrine-..." was added by hand, from d2r.org (the symbols) and maxroll.gg (health, mana, plain).
- Everything else, bosses above all, is on diablo2.io.
"""

from __future__ import annotations

from concurrent.futures import ThreadPoolExecutor
import io
import sys
import urllib.request

from PIL import Image  # ty: ignore[import-not-found] - comes from `uv run --with pillow`

from art import load, PICTURES

GAME_ART = "https://d2r.org/images"
OTHER_ART = "https://diablo2.io/styles/zulu/theme/images/items"
# Monsters come much larger than items.
TALLEST = 170
# Runes and gems stand in lines of text.
TALLEST_ICON = 72
# Small enough for a page that carries every picture, and no visible loss at this size.
QUALITY = {"quality": 75, "alpha_quality": 60, "method": 6}


def address(name: str) -> str:
    """Return where a picture comes from."""
    if name.startswith("hd-"):
        return f"{GAME_ART}/items/{name.replace('-', '/')}.png"
    if name.startswith("quest-"):
        return f"{GAME_ART}/quests/{name.removeprefix('quest-')}.png"
    return f"{OTHER_ART}/{name}_graphic.png"


def fetch(name: str, tallest: int) -> str | None:
    """Save one picture without its empty border; return the problem, if there is one."""
    request = urllib.request.Request(  # ruff: ignore[suspicious-url-open-usage] - fixed https site
        address(name), headers={"User-Agent": "Mozilla/5.0"}
    )
    try:
        with urllib.request.urlopen(request, timeout=60) as answer:  # ruff: ignore[suspicious-url-open-usage] - as above
            picture = Image.open(io.BytesIO(answer.read())).convert("RGBA")
    except OSError as error:
        return f"{name}: {error}"
    picture = picture.crop(picture.getbbox())
    picture.thumbnail((tallest, tallest))
    picture.save(PICTURES / f"{name}.webp", **QUALITY)
    return None


def main() -> int:
    """Fetch what is missing and return the exit status."""
    art = load()
    icons = set(art["icons"].values())
    wanted = {name for names in art.values() for name in names.values()}
    missing = sorted(name for name in wanted if not (PICTURES / f"{name}.webp").exists())
    sizes = [TALLEST_ICON if name in icons else TALLEST for name in missing]
    with ThreadPoolExecutor(6) as pool:
        problems = [problem for problem in pool.map(fetch, missing, sizes) if problem]
    print(f"{len(missing) - len(problems)} of {len(missing)} missing pictures saved")
    for problem in problems:
        print(problem, file=sys.stderr)
    return 1 if problems else 0


if __name__ == "__main__":
    sys.exit(main())
