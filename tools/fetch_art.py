#!/usr/bin/env python3
"""Download the item pictures named in data/art.json that web/assets/items/ does not have yet.

Run by hand with `just fetch-art`; the results are committed. To add an item, add its name and
its picture to data/art.json first. The start of a picture's name says where it comes from:

- "hd-weapon-axe-axe" is /images/items/hd/weapon/axe/axe.png on d2r.org.
- "colored-cgrn-armor-helmet-cap_hat" is that site's armor/helmet/cap_hat with the colors of the
  diablo2.io picture that "colors" in data/art.json names. The site has colored pictures too, but
  they paint handles, straps and gems as well, which the game does not.
- "hd-tint-dpur-armor-helmet-cap_hat" is such a colored picture, for an item that is all one color.
- "portrait-rogueicon" is /images/hireables/rogueicon.png on d2r.org.
- "model-roguehire" is the first frame of /monsters/loops/roguehire.webp on d2runewizard.com.
- "quest-a1q1" is /images/quests/a1q1.png on d2r.org.
- "skill-sor-22" is /images/hd/skills/sor/22.webp on d2r.org; the number is IconCel in skilldesc.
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
from recolor import recolor

GAME_ART = "https://d2r.org/images"
MODELS = "https://d2runewizard.com/monsters/loops"
OTHER_ART = "https://diablo2.io/styles/zulu/theme/images/items"
# Monsters come much larger than items.
TALLEST = 170
# Runes and gems stand in lines of text.
TALLEST_ICON = 72
# Mercenaries stand next to their table.
TALLEST_MODEL = 360
# Small enough for a page that carries every picture, and no visible loss at this size.
QUALITY = {"quality": 75, "alpha_quality": 60, "method": 6}


def address(name: str) -> str:
    """Return where a picture comes from."""
    if name.startswith("hd-"):
        return f"{GAME_ART}/items/{name.replace('-', '/')}.png"
    if name.startswith("portrait-"):
        return f"{GAME_ART}/hireables/{name.removeprefix('portrait-')}.png"
    if name.startswith("model-"):
        return f"{MODELS}/{name.removeprefix('model-')}.webp"
    if name.startswith("quest-"):
        return f"{GAME_ART}/quests/{name.removeprefix('quest-')}.png"
    if name.startswith("skill-"):
        return f"{GAME_ART}/hd/skills/{name.removeprefix('skill-').replace('-', '/')}.webp"
    return f"{OTHER_ART}/{name}_graphic.png"


def download(name: str) -> Image.Image:
    """Return one picture without its empty border."""
    request = urllib.request.Request(  # ruff: ignore[suspicious-url-open-usage] - fixed https sites
        address(name), headers={"User-Agent": "Mozilla/5.0"}
    )
    with urllib.request.urlopen(request, timeout=60) as answer:  # ruff: ignore[suspicious-url-open-usage] - as above
        picture = Image.open(io.BytesIO(answer.read())).convert("RGBA")
    return picture.crop(picture.getbbox())


def fetch(name: str, tallest: int, colors: str | None) -> str | None:
    """Save one picture; return the problem, if there is one."""
    try:
        picture = download(f"hd-{name.split('-', 2)[2]}" if colors else name)
        picture.thumbnail((tallest, tallest))
        if colors:
            picture = recolor(picture, download(colors))
    except OSError as error:
        return f"{name}: {error}"
    picture.save(PICTURES / f"{name}.webp", **QUALITY)
    return None


def tallest(name: str, icons: set[str]) -> int:
    """Return the longest side a picture may have, in pixels."""
    if name in icons or name.startswith("skill-"):
        return TALLEST_ICON
    return TALLEST_MODEL if name.startswith("model-") else TALLEST


def main() -> int:
    """Fetch what is missing and return the exit status."""
    art = load()
    colors = art.pop("colors")
    icons = set(art["icons"].values())
    wanted = {name for names in art.values() for name in names.values()}
    missing = sorted(name for name in wanted if not (PICTURES / f"{name}.webp").exists())
    sizes = [tallest(name, icons) for name in missing]
    sources = [colors.get(name) for name in missing]
    with ThreadPoolExecutor(6) as pool:
        problems = [problem for problem in pool.map(fetch, missing, sizes, sources) if problem]
    print(f"{len(missing) - len(problems)} of {len(missing)} missing pictures saved")
    for problem in problems:
        print(problem, file=sys.stderr)
    return 1 if problems else 0


if __name__ == "__main__":
    sys.exit(main())
