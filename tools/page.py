"""Breakpoint tables, icons and the final single-file page."""

from __future__ import annotations

import base64
from dataclasses import dataclass
import json
import re
from typing import TYPE_CHECKING

from art import load, PICTURES
from bundle import bundle
from gamedata import GameDataError, read_json, ROOT

if TYPE_CHECKING:
    from pathlib import Path

    from gamedata import Row

WEB = ROOT / "web"
ICONS = ROOT / "sources" / "original"
MEDIA_TYPES = {".woff2": "font/woff2", ".png": "image/png", ".webp": "image/webp"}


@dataclass(frozen=True)
class Animation:
    """How long an animation runs: its frames, its speed and the frames shared by a repeat."""

    length: int
    speed: int
    loop: int


@dataclass(frozen=True)
class Rule:
    """How one speed stat works: base rate, cap on the effective bonus, highest value to list."""

    base: int
    cap: int | None
    limit: int


def curve(animation: Animation, rule: Rule) -> list[list[int]]:
    """Return [value, frames] for each value of a stat that makes the animation shorter."""
    points: list[list[int]] = []
    for value in range(rule.limit + 1):
        effective = 120 * value // (120 + value)
        if rule.cap is not None:
            effective = min(effective, rule.cap)
        step = animation.speed * (rule.base + effective) // 100
        frames = -(-256 * animation.length // step) - animation.loop
        if not points or frames != points[-1][1]:
            points.append([value, frames])
    return points


def breakpoints() -> Row:
    """Read data/breakpoints.json and compute the tables."""
    tables = read_json(ROOT / "data" / "breakpoints.json")
    tables.pop("_comment")
    for table in tables.values():
        rule = Rule(table["base"], table["cap"], table["max"])
        rows = []
        for cls, label, *spec in table["rows"]:
            # A row holds either the animation values or, once, the finished points.
            points = spec[0] if len(spec) == 1 else curve(Animation(*spec), rule)
            rows.append({"cls": cls, "label": label, "points": points})
        table["rows"] = rows
    return tables


def data_uri(path: Path) -> str:
    """Return a file as a data URI."""
    encoded = base64.b64encode(path.read_bytes()).decode()
    return f"data:{MEDIA_TYPES[path.suffix]};base64,{encoded}"


def icons() -> dict[str, str]:
    """Return the pictures the scripts use as data URIs."""
    small = load()["icons"]
    files = {name: PICTURES / f"{picture}.webp" for name, picture in small.items()}
    items = (p for p in PICTURES.glob("*.webp") if p.stem not in small.values())
    files |= {f"item-{p.stem}": p for p in items}
    files |= {"wp": ICONS / "pics" / "wp.png", "terror": ICONS / "pics" / "terror_mob.png"}
    files["armor-looks"] = WEB / "assets" / "armor-looks.webp"
    return {name: data_uri(path) for name, path in sorted(files.items())}


def inline_assets(css: str) -> str:
    """Replace url(asset:name) with the file from web/assets, so the page stays one file."""

    def one(match: re.Match[str]) -> str:
        return f"url({data_uri(WEB / 'assets' / match[1])})"

    return re.sub(r"url\(asset:([\w.-]+)\)", one, css)


def render(data: Row) -> str:
    """Put the data, styles and scripts into web/index.html.

    Raises:
        GameDataError: The template does not hold each marker exactly once.
    """

    def source(name: str) -> str:
        return (WEB / name).read_text(encoding="utf-8")

    # "</" must not appear inside an inline script.
    payload = json.dumps(data, separators=(",", ":")).replace("</", "<\\/")
    parts = {
        "/*STYLE*/": inline_assets(source("style.css")),
        "/*DATA*/": f"const D2={payload};",
        "/*IAS*/": source("ias.js"),
        "/*ITEMS*/": source("items.js"),
        "/*LOOT*/": source("loot.js"),
        "/*MANA*/": source("mana.js"),
        "/*XP*/": source("experience.js"),
        "/*COMBAT*/": source("combat.js"),
        "/*APP*/": bundle(WEB / "app" / "main.js"),
    }
    html = source("index.html")
    for marker, content in parts.items():
        if html.count(marker) != 1:
            msg = f"index.html must contain {marker} once"
            raise GameDataError(msg)
        html = html.replace(marker, content)
    return html
