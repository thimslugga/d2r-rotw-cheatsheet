"""Drop chances from the treasure classes, and what lives in each area of Hell.

The rules are those of sources/d2data/item-drop-spec.md: sections 5.1 (which class a monster
drops from), 7.2 (upgrade by monster level) and 8 (picks, NoDrop and player count).
"""

from __future__ import annotations

from functools import cache
from typing import TYPE_CHECKING

from gamedata import read_json

if TYPE_CHECKING:
    from collections.abc import Iterator

    from gamedata import GameData, Row

# Runes from Vex up are the ones players call high runes.
FIRST_HIGH_RUNE, RUNES = 26, 33
HIGH_RUNES = frozenset(f"r{i:02}" for i in range(FIRST_HIGH_RUNE, RUNES + 1))
MOST_ENTRIES = 10
# /players 8 counts as four and a half, rounded down, because nobody shares the party.
PLAYERS_8 = 4
CLASS_COLUMNS = {"champion": "TreasureClassChamp(H)", "unique": "TreasureClassUnique(H)"}
# What most melee monsters in Act 5 of Hell drop from.
COMMON_MONSTER = "Act 5 (H) H2H C"
# Drop classes in Hell that hold a key, with the key's item code.
KEY_CLASSES = {
    "Key of Terror": ("Countess Item (H)", "pk1"),
    "Key of Hate": ("Summoner (H)", "pk2"),
    "Key of Destruction": ("Nihlathak (H)", "pk3"),
}


def scaled_nodrop(weight: int, total: int, players: int) -> int:
    """Return the weight of an empty pick for an effective number of players."""
    if players <= 1 or not weight:
        return weight
    empty = (weight / (weight + total)) ** players
    return int(empty * total / (1 - empty))


class Drops:
    """Answers how often something drops."""

    def __init__(self, game: GameData) -> None:
        """Index the treasure classes and read the counted monsters."""
        rows = sorted(game.table("treasureclassex"), key=lambda r: r["lineNumber"])
        self.classes = {r["Treasure Class"]: r for r in rows if r.get("Treasure Class")}
        self._order = list(self.classes.values())
        self._place = {name: i for i, name in enumerate(self.classes)}
        self._monsters = {r["Id"]: r for r in game.table("monstats") if r.get("Id")}
        self._supers = {r["hcIdx"]: r for r in game.table("superuniques") if "hcIdx" in r}
        population = read_json(game.root.parent / "pop" / "d2r-rotw_population.json")
        self.levels = {r["id"]: r["difficulties"].get("hell") for r in population["levels"]}
        self.expected = cache(self._expected)

    @staticmethod
    def entries(row: Row) -> list[tuple[str, int]]:
        """Return what one drop class holds, with the weight of each entry."""
        out = []
        for i in range(1, MOST_ENTRIES + 1):
            if not row.get(f"Item{i}"):
                break
            out.append((str(row[f"Item{i}"]).strip('"'), row.get(f"Prob{i}") or 0))
        return out

    def _expected(self, name: str, wanted: frozenset[str], players: int) -> float:
        """Return how many wanted items one drop from this class holds on average."""
        if name in wanted:
            return 1.0
        row = self.classes.get(name)
        if row is None:
            return 0.0
        entries, picks = self.entries(row), row.get("Picks") or 1
        if picks < 0:
            sequence = self.in_sequence(entries, -picks)
            return sum(n * self.expected(entry, wanted, players) for entry, n in sequence)
        total = sum(weight for _, weight in entries)
        if not total:
            return 0.0
        held = sum(w * self.expected(entry, wanted, players) for entry, w in entries)
        return picks * held / (total + scaled_nodrop(row.get("NoDrop") or 0, total, players))

    @staticmethod
    def in_sequence(entries: list[tuple[str, int]], picks: int) -> Iterator[tuple[str, int]]:
        """Return how often each entry comes up in a class that drops them one after another."""
        for entry, weight in entries:
            times = min(weight, picks)
            picks -= times
            yield entry, times

    def upgraded(self, name: str, level: int) -> str:
        """Return the class that replaces this one for a monster of a level."""
        i = self._place[name]
        group = self._order[i].get("group")
        while group and i + 1 < len(self._order):
            following = self._order[i + 1]
            if following.get("group") != group or (following.get("level") or 0) > level:
                break
            i += 1
        return self._order[i]["Treasure Class"]

    def _class_of(self, monster: str, quality: str, level: int) -> str | None:
        row = self._monsters[monster]
        name = row.get(CLASS_COLUMNS.get(quality, "TreasureClass(H)"))
        fixed = row.get("boss") or row.get("NoRatio")
        return name if fixed or name is None else self.upgraded(name, level)

    def key_chances(self) -> dict[str, list[int]]:
        """Return N of "1 in N kills" per key, for one player and for /players 8."""
        out = {}
        for key, (name, code) in KEY_CLASSES.items():
            row, wanted = self.classes[name], frozenset([code])
            picks = row["Picks"]
            chances = [self.expected(name, wanted, n) / picks for n in (1, PLAYERS_8)]
            out[key] = [round(1 / (1 - (1 - c) ** picks)) for c in chances]
        return out

    def empty_picks(self) -> list[int]:
        """Return the percentage of empty picks of a common Hell monster for 1 to 4 players."""
        row = self.classes[COMMON_MONSTER]
        total = sum(weight for _, weight in self.entries(row))
        empty = [scaled_nodrop(row["NoDrop"], total, n) for n in range(1, PLAYERS_8 + 1)]
        return [round(100 * n / (n + total)) for n in empty]

    def population(self) -> dict[int, Row]:
        """Return the monsters, elite packs and clears per high rune of each area in Hell."""
        areas = {level_id: self.area(level_id) for level_id in self.levels}
        return {level_id: area for level_id, area in areas.items() if area}

    def _groups(self, area: Row) -> Iterator[tuple[str, str, int, float]]:
        """List the monsters of an area as (monster, quality, level, how many per game)."""
        packs = [(m, p["types"]) for m, p in area["packs"].items()]
        for monster, qualities in packs:
            for quality, levels in qualities.items():
                for level, bucket in levels.items():
                    yield monster, quality, int(level), bucket["packs"]
                    yield from self._members(bucket)
        for boss in area["superuniques"].values():
            for bucket in boss["mlvl"].values():
                yield from self._members(bucket)

    @staticmethod
    def _members(bucket: Row) -> Iterator[tuple[str, str, int, float]]:
        for monster, qualities in bucket["members"].items():
            for quality, levels in qualities.items():
                for level, count in levels.items():
                    yield monster, quality, int(level), count

    def _super_runes(self, area: Row) -> float:
        out = 0.0
        for boss in area["superuniques"].values():
            named = self._supers[boss["superuniqueId"]].get("TC(H)")
            if not named:  # The Ancients drop nothing.
                continue
            fixed = self._monsters[boss["monster"]]
            for level, bucket in boss["mlvl"].items():
                drops = named
                if not (fixed.get("boss") or fixed.get("NoRatio")):
                    drops = self.upgraded(drops, int(level))
                out += bucket["packs"] * self.expected(drops, HIGH_RUNES, 1)
        return out

    def area(self, level_id: int) -> Row | None:
        """Return average monsters, elite packs and full clears per high rune in Hell."""
        area = self.levels.get(level_id)
        if not area or not area.get("total"):
            return None
        runes, elites = self._super_runes(area), 0.0
        for monster, quality, level, count in self._groups(area):
            drops = self._class_of(monster, quality, level)
            if drops:
                runes += count * self.expected(drops, HIGH_RUNES, 1)
        elites += sum(boss["total"] for boss in area["superuniques"].values())
        for pack in area["packs"].values():
            for quality in CLASS_COLUMNS:
                buckets = pack["types"].get(quality, {}).values()
                elites += sum(b["packs"] for b in buckets)
        return {
            "monsters": round(area["total"]),
            "packs": round(elites, 1),
            "clears": round(1 / runes) if runes else None,
        }
