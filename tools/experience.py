"""How much experience the monsters of each area are worth.

The number of monsters comes from the population counts in sources/d2data/pop. The rules are in
web/experience.js.
"""

from __future__ import annotations

from collections import defaultdict
from typing import TYPE_CHECKING

from drops import monster_groups
from gamedata import read_json

if TYPE_CHECKING:
    from collections.abc import Iterator

    from gamedata import GameData, Row

    # Monster id, quality, monster level and how many per game.
    type Group = tuple[str, str, int, float]

# The column endings of each difficulty.
SUFFIXES = {"normal": "", "nightmare": "(N)", "hell": "(H)"}
# How a monster counts, by position in KINDS of web/experience.js.
NORMAL, CHAMPION, UNIQUE, BOSS = range(4)
QUALITIES = {
    "normal": NORMAL,
    "champion": CHAMPION,
    "unique": UNIQUE,
    "minion": UNIQUE,
    "superunique": UNIQUE,
    "boss": BOSS,
    "primevil": BOSS,
}
LEVELS_ADDED = {NORMAL: 0, CHAMPION: 2, UNIQUE: 3, BOSS: 0}
DIGITS = 2


def scale(game: GameData) -> dict[str, list[int]]:
    """Return the percentage that monster experience grows to, by difficulty and monster level."""
    rows = sorted(game.table("monlvl"), key=lambda r: r["Level"])
    return {name: [r[f"L-XP{suffix}"] for r in rows] for name, suffix in SUFFIXES.items()}


def _groups(area: Row) -> Iterator[Group]:
    """List all monsters of an area. The super uniques themselves are counted apart."""
    yield from monster_groups(area)
    for boss in area["superuniques"].values():
        for level, bucket in boss["mlvl"].items():
            yield boss["monster"], "superunique", int(level), bucket["packs"]


def _kind(quality: str, level: int, natural: int) -> tuple[int, int]:
    """Return how a monster counts and the level it has without the bonus of its quality.

    A berserker is the one kind of champion that is 3 levels up. It is worth as much as a unique.
    """
    kind = QUALITIES[quality]
    if kind == CHAMPION and level - natural == LEVELS_ADDED[UNIQUE]:
        kind = UNIQUE
    return kind, level - LEVELS_ADDED[kind]


def areas(game: GameData) -> dict[str, dict[int, list[list[float]]]]:
    """Return per difficulty and area the monsters as [experience, level, kind, how many]."""
    monsters = {r["Id"]: r for r in game.table("monstats") if r.get("Id")}
    levels = read_json(game.root.parent / "pop" / "d2r-rotw_population.json")["levels"]
    out: dict[str, dict[int, list[list[float]]]] = {name: {} for name in SUFFIXES}
    for name, suffix in SUFFIXES.items():
        for place in levels:
            area = place["difficulties"].get(name)
            if not area or not area.get("total"):
                continue
            counts: dict[tuple[int, int, int], float] = defaultdict(float)
            for monster_id, quality, level, count in _groups(area):
                monster = monsters[monster_id]
                own = name == "normal" or monster.get("boss")
                natural = monster[f"Level{suffix}"] if own else area["areaLevel"]
                kind, base = _kind(quality, level, natural)
                worth = monster.get(f"Exp{suffix}") or 0
                counts[worth, base, kind] += count
            out[name][place["id"]] = [
                [*key, round(count, DIGITS)] for key, count in sorted(counts.items())
            ]
    return out
