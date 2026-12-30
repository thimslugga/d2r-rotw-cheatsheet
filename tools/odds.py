"""How often each base item drops from the bosses players farm, for unique and set odds.

The rules are those of sources/d2data/item-drop-spec.md: section 8 (picks, quality modifiers and
the limit of six items) and appendix A.2 (the automatic classes, such as "weap87").
"""

from __future__ import annotations

from collections import defaultdict
from functools import cache
import re
from typing import TYPE_CHECKING

from drops import PLAYERS_8, scaled_nodrop

if TYPE_CHECKING:
    from collections.abc import Iterator

    from drops import Drops
    from gamedata import GameData, Row

    # The base item and the unique and set modifiers of the classes it came through.
    type Drop = tuple[str, int, int]
    # The chance that 0, 1, 2 ... items have dropped so far.
    type Fallen = list[float]

MOST_ITEMS = 6
AUTOMATIC = re.compile(r"([a-z]+)(\d+)")
BAND = 3
THROWING_POTION = "tpot"
HELL = "TreasureClass(H)"
# Bosses with a level of their own, by their row in monstats.
BOSSES = {
    "Andariel": "andariel",
    "Duriel": "duriel",
    "The Summoner": "summoner",
    "Mephisto": "mephisto",
    "Diablo": "diablo",
    "Baal": "baalcrab",
}
TERROR = "TreasureClassDesecrated(H)"
# The essence and the statue of each act boss.
ACT_BOSS_ITEMS = {
    "Andariel": ("tes", "ua1"),
    "Duriel": ("tes", "ua2"),
    "Mephisto": ("ceh", "ua3"),
    "Diablo": ("bet", "ua4"),
    "Baal": ("fed", "ua5"),
}
# Named monsters, by their row in superuniques and the area they live in.
NAMED = {
    "The Countess": (6, 25),
    "Council member": (26, 83),
    "The Cow King": (39, 39),
    "Pindleskin": (52, 121),
    "Nihlathak": (60, 124),
}
# Elite monsters in Act 5 areas of level 85, with their bonus to the monster level.
ELITES = {
    "Champion, level 85 area": ("Act 5 (H) Champ C", 87),
    "Unique monster, level 85 area": ("Act 5 (H) Unique C", 88),
}
DIGITS = 4


class ItemOdds:
    """Counts the base items that one kill drops on average, for an effective number of players."""

    def __init__(self, game: GameData, drops: Drops, players: int) -> None:
        """Use the drop classes that are already read."""
        self._game, self._drops, self._players = game, drops, players
        self._last: frozenset[str] = frozenset()
        self._bands = self._automatic_classes()
        self._single = cache(self._one_pick)

    def _automatic_classes(self) -> dict[str, list[tuple[str, int]]]:
        """List the items of each automatic class with their weight."""
        kinds = {code for code, row in self._game.types.items() if row.get("TreasureClass") == 1}
        out = defaultdict(list)
        for code, row in self._game.items.items():
            if row.get("spawnable") != 1 or row.get("quest") or row["type"] == THROWING_POTION:
                continue
            band = -(-row["level"] // BAND) * BAND
            weight = max(self._game.types[row["type"]].get("Rarity") or 0, 1)
            for kind in kinds.intersection(self._game.lineage(row["type"])):
                out[f"{kind}{band}"].append((code, weight))
        return out

    def _is_automatic(self, name: str) -> bool:
        match = AUTOMATIC.fullmatch(name)
        return bool(match) and name not in self._game.items and name not in self._drops.classes

    def _modifiers(self, name: str, above: tuple[int, int]) -> tuple[int, int]:
        row = self._drops.classes[name]
        return max(above[0], row.get("Unique") or 0), max(above[1], row.get("Set") or 0)

    def _is_single(self, name: str) -> bool:
        """Tell whether an entry gives one item at most."""
        row = self._drops.classes.get(name)
        if row is None:
            return True
        picks = row.get("Picks") or 1
        return picks == 1 and all(self._is_single(entry) for entry, _ in self._drops.entries(row))

    def _one_pick(self, name: str, above: tuple[int, int]) -> dict[Drop, float]:
        """Return the chance of each base item from an entry that gives one item at most."""
        if self._is_automatic(name):
            total = sum(weight for _, weight in self._bands[name])
            return {(code, *above): weight / total for code, weight in self._bands[name]}
        row = self._drops.classes.get(name)
        if row is None:
            return {(name, *above): 1.0}
        entries, modifiers = self._drops.entries(row), self._modifiers(name, above)
        total = sum(weight for _, weight in entries)
        total += scaled_nodrop(row.get("NoDrop") or 0, total, self._players)
        out: dict[Drop, float] = defaultdict(float)
        for entry, weight in entries:
            for drop, chance in self._single(entry, modifiers).items():
                out[drop] += chance * weight / total
        return out

    def _resolve(
        self, name: str, above: tuple[int, int], fallen: Fallen, *, counts: dict[Drop, float]
    ) -> Fallen:
        """Drop from a class, add what falls to the counts, and return how many items fell."""
        if self._is_single(name):
            chances = self._single(name, above)
            for drop, chance in chances.items():
                counts[drop] += chance * sum(fallen)
            hit = sum(chances.values())
            # A kill that ends the count goes no further, so it is left out of what falls next.
            onward = sum(n for drop, n in chances.items() if drop[0] not in self._last)
            return [
                n * (1 - hit) + before * onward
                for n, before in zip(fallen, [0.0, *fallen[:-1]], strict=True)
            ]
        row, modifiers = self._drops.classes[name], self._modifiers(name, above)
        entries, picks = self._drops.entries(row), row.get("Picks") or 1
        if picks < 0:
            for entry, times in self._drops.in_sequence(entries, -picks):
                for _ in range(times):
                    fallen = self._resolve(entry, modifiers, fallen, counts=counts)
            return fallen
        total = sum(weight for _, weight in entries)
        empty = scaled_nodrop(row.get("NoDrop") or 0, total, self._players)
        for _ in range(picks):
            after = [n * empty / (total + empty) for n in fallen]
            for entry, weight in entries:
                share = [n * weight / (total + empty) for n in fallen]
                then = self._resolve(entry, modifiers, share, counts=counts)
                after = [a + b for a, b in zip(after, then, strict=True)]
            fallen = after
        return fallen

    def counts(self, name: str) -> dict[Drop, float]:
        """Return how many of each base item one kill drops on average."""
        counts: dict[Drop, float] = defaultdict(float)
        self._resolve(name, (0, 0), [1.0] + [0.0] * (MOST_ITEMS - 1), counts=counts)
        return counts

    def chance(self, name: str, wanted: frozenset[str]) -> float:
        """Return the chance that one kill drops at least one of the wanted items."""
        self._last = wanted
        counts = self.counts(name)
        self._last = frozenset()
        return sum(n for drop, n in counts.items() if drop[0] in wanted)


def _places(game: GameData, drops: Drops) -> Iterator[tuple[str, str, int]]:
    """List the farmed monsters as (name, drop class, monster level)."""
    monsters = {r["Id"]: r for r in game.table("monstats") if r.get("Id")}
    supers = {r["hcIdx"]: r for r in game.table("superuniques") if "hcIdx" in r}
    for name, monster in BOSSES.items():
        yield name, monsters[monster][HELL], monsters[monster]["Level(H)"]
    for name, (number, area) in NAMED.items():
        found = drops.levels[area]["superuniques"].values()
        boss = next(b for b in found if b["superuniqueId"] == number)
        level = int(next(iter(boss["mlvl"])))
        dropped = supers[number]["TC(H)"]
        if not monsters[boss["monster"]].get("boss"):
            dropped = drops.upgraded(dropped, level)
        yield name, dropped, level
    for name, (dropped, level) in ELITES.items():
        yield name, drops.upgraded(dropped, level), level


def sources(game: GameData, drops: Drops, wanted: set[str]) -> list[Row]:
    """Return per farmed monster how many of each wanted base it drops, for 1 to 4 players.

    Each drop is [code, unique modifier, set modifier, counts].
    """
    kills = [ItemOdds(game, drops, players) for players in range(1, PLAYERS_8 + 1)]
    out = []
    for name, dropped, level in _places(game, drops):
        counts = [kill.counts(dropped) for kill in kills]
        found = sorted(drop for drop in counts[0] if drop[0] in wanted)
        drops_of = [[*d, [float(f"{c[d]:.{DIGITS}g}") for c in counts]] for d in found]
        out.append({"name": name, "level": level, "drops": drops_of})
    return out


def boss_items(game: GameData, drops: Drops) -> list[Row]:
    """Return N of "1 in N kills" in Hell for the essence and the statue of each act boss.

    Each is for one player and for /players 8. A statue also has the pair for a terrorized boss.
    """
    monsters = {r["Id"]: r for r in game.table("monstats") if r.get("Id")}
    kills = [ItemOdds(game, drops, players) for players in (1, PLAYERS_8)]

    def one_in(name: str, code: str) -> list[float]:
        return [round(1 / kill.chance(name, frozenset([code])), 1) for kill in kills]

    out = []
    for name, (essence, statue) in ACT_BOSS_ITEMS.items():
        row = monsters[BOSSES[name]]
        out.append(
            {
                "boss": name,
                "essence": game.item_name(essence),
                "statue": game.item_name(statue),
                "essenceIn": one_in(row[HELL], essence),
                "statueIn": one_in(row[HELL], statue),
                "terrorIn": one_in(row[TERROR], statue),
            }
        )
    return out


def ratios(game: GameData) -> Row:
    """Return the quality ratios as [ratio, divisor, least], for ordinary and class items."""
    rows = [r for r in game.table("itemratio") if r["Version"] == 1 and r["Uber"] == 1]
    return {
        ("class" if row["Class Specific"] else "other"): {
            quality.lower(): [row[quality], row[f"{quality}Divisor"], row[f"{quality}Min"]]
            for quality in ("Unique", "Set")
        }
        for row in rows
    }


def bases(game: GameData, wanted: set[str]) -> dict[str, list[int]]:
    """Return the item level of each base, and 1 when its own type belongs to a class."""
    return {
        code: [
            game.items[code]["level"],
            int(bool(game.types[game.items[code]["type"]].get("Class"))),
        ]
        for code in sorted(wanted)
    }
