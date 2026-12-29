#!/usr/bin/env python3
"""Download the item pictures named in data/art.json that web/assets/items/ does not have yet.

Run by hand with `just fetch-art`; the results are committed. To add an item, add its name and
the site's picture name to data/art.json first. The site has no shrines: those pictures come from
d2r.org (the symbols) and maxroll.gg (health, mana and plain), and were added by hand.
"""

from __future__ import annotations

from concurrent.futures import ThreadPoolExecutor
import io
import sys
import urllib.request

from PIL import Image  # ty: ignore[import-not-found] - comes from `uv run --with pillow`

from art import load, PICTURES

SITE = "https://diablo2.io/styles/zulu/theme/images/items"
# Monsters come much larger than items.
TALLEST = 170
# Small enough for a page that carries every picture, and no visible loss at this size.
QUALITY = {"quality": 75, "alpha_quality": 60, "method": 6}


def fetch(name: str) -> str | None:
    """Save one picture without its empty border; return the problem, if there is one."""
    request = urllib.request.Request(  # ruff: ignore[suspicious-url-open-usage] - fixed https site
        f"{SITE}/{name}_graphic.png", headers={"User-Agent": "Mozilla/5.0"}
    )
    try:
        with urllib.request.urlopen(request, timeout=60) as answer:  # ruff: ignore[suspicious-url-open-usage] - as above
            picture = Image.open(io.BytesIO(answer.read())).convert("RGBA")
    except OSError as error:
        return f"{name}: {error}"
    picture = picture.crop(picture.getbbox())
    picture.thumbnail((TALLEST, TALLEST))
    picture.save(PICTURES / f"{name}.webp", **QUALITY)
    return None


def main() -> int:
    """Fetch what is missing and return the exit status."""
    wanted = {name for names in load().values() for name in names.values()}
    missing = sorted(name for name in wanted if not (PICTURES / f"{name}.webp").exists())
    with ThreadPoolExecutor(6) as pool:
        problems = [problem for problem in pool.map(fetch, missing) if problem]
    print(f"{len(missing) - len(problems)} of {len(missing)} missing pictures saved")
    for problem in problems:
        print(problem, file=sys.stderr)
    return 1 if problems else 0


if __name__ == "__main__":
    sys.exit(main())
