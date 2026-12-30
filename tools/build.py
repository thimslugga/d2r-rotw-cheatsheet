#!/usr/bin/env python3
"""Build dist/index.html, one self-contained page, from the game tables and web sources."""

from __future__ import annotations

import argparse
import json
import sys
from typing import TYPE_CHECKING

from art import attach, load
from crafting import CraftingLists
from drops import Drops
import experience
from gamedata import CLASS_NAMES, GAME_TABLES, GameData, read_json, ROOT
from items import ItemLists
import odds
from page import breakpoints, icons, render
from skills import Skills
from staffmods import staff_mods
from stats import StatText
from world import WorldLists

if TYPE_CHECKING:
    from collections.abc import Sequence

    from gamedata import Row

OUTPUT = ROOT / "dist" / "index.html"
# Curated entries that are merged into other lists.
MERGED = {
    "formerNames",
    "directions",
    "mercWear",
    "runeChestAct",
    "setClasses",
    "shrines",
    "topRunewords",
    "skillerTiers",
}
COUNTED = ("runewords", "uniques", "sets", "bases", "cube", "areas", "zones")


def collect() -> Row:
    """Return everything the page shows."""
    curated = read_json(ROOT / "data" / "curated.json")
    game = GameData()
    text = StatText(game)
    items = ItemLists(text, curated)
    crafting = CraftingLists(text)
    world = WorldLists(game, curated)
    drops = Drops(game)
    data: Row = {
        **{key: value for key, value in curated.items() if key not in MERGED},
        "classNames": CLASS_NAMES,
        "runes": items.runes(crafting.recipes),
        "gems": items.gems(),
        "runewords": items.runewords(),
        "bases": items.bases(),
        "armorLooks": items.armor_looks(),
        "uniques": items.uniques(),
        "sets": items.sets(),
        "cube": crafting.cube(),
        "classes": world.classes(),
        "manaRecovery": world.mana_recovery(),
        "xp": world.experience(),
        "xpScale": experience.scale(game),
        "xpAreas": experience.areas(game),
        "mercs": world.mercenaries(),
        "mercWear": world.mercenary_wear(),
        "skills": Skills(game).skills(),
        "skillers": world.skillers(),
        "affixes": crafting.affixes(),
        "staffMods": staff_mods(game),
        "trinkets": crafting.trinkets(),
        "areas": world.areas(),
        "zones": world.zones(),
        "terror": world.terror(),
        "bosses": world.bosses(),
        "shrines": world.shrines(),
        "breakpoints": breakpoints(),
        "gamble": world.gamble(),
        "belts": world.belts(),
        "population": drops.population(),
        "keyChances": drops.key_chances(),
        "bossItems": odds.boss_items(game, drops),
        "emptyPicks": drops.empty_picks(),
        "icons": icons(),
    }
    named = [*data["uniques"], *(item for group in data["sets"] for item in group["items"])]
    wanted = {item["code"] for item in named if item["weight"]}
    data["odds"] = {
        "sources": odds.sources(game, drops, wanted),
        "ratios": odds.ratios(game),
        "bases": odds.bases(game, wanted),
    }
    art = load()
    for kind in ("uniques", "bases", "quests", "shrines", "mercs", "skills"):
        attach(data[kind], art[kind])
    attach([item for group in data["sets"] for item in group["items"]], art["sets"])
    return data | {"itemArt": art["named"]}


def main(argv: Sequence[str] | None = None) -> int:
    """Run the command line and return the exit status."""
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--data",
        action="store_true",
        help="print the page data as JSON instead of writing the page",
    )
    args = parser.parse_args(argv)
    if not GAME_TABLES.is_dir():
        print("build: sources/ is missing; run scripts/fetch-sources.sh first", file=sys.stderr)
        return 1
    data = collect()
    if args.data:
        print(json.dumps(data, indent=1))
        return 0
    OUTPUT.parent.mkdir(exist_ok=True)
    OUTPUT.write_text(render(data), encoding="utf-8")
    counts = ", ".join(f"{len(data[key])} {key}" for key in COUNTED)
    print(f"{OUTPUT.relative_to(ROOT)}: {OUTPUT.stat().st_size // 1024} KiB, {counts}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
