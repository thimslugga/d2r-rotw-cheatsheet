"""Magic affixes and Horadric Cube recipes for the page."""

from __future__ import annotations

import re
from typing import TYPE_CHECKING

from gamedata import filled
from stats import numbered

if TYPE_CHECKING:
    from gamedata import Row
    from stats import StatText

AFFIX_TABLES = {"prefixes": "magicprefix", "suffixes": "magicsuffix", "automatic": "automagic"}
CRAFTABLE_JEWELRY = ("amu", "rin")
TRINKETS = (*CRAFTABLE_JEWELRY, "jew", "cm1", "cm2", "cm3")

CRAFTED = re.compile(r"(Hit Power|Blood|Caster|Safety) ")
# Recipes whose description text is out of date name their ingredients like this.
STALE = "Uber Ancient"
HELL_ONLY = 2
# The first pattern that matches a recipe's description names its group.
RECIPE_GROUPS = (
    (r"Rune$", "Rune upgrades"),
    # Before the portals, because clearing sockets takes a Scroll of Town Portal.
    (r"Clear Sockets|Add 1 Socket", "Sockets"),
    (r"-> Socketed (Torso|Weapon|Helm|Shield|Magic Weapon)", "Sockets"),
    (r"Portal", "Portals"),
    (STALE, "Sunder charms"),
    (r"(Exceptional|Elite) (Unique|Set|Rare)", "Item upgrades"),
    (r"Repaired|Low Quality (Weapon|Armor)", "Repair"),
    (r"Re-rolled|Rare Item", "Re-rolls: magic and rare items"),
    (r"^3 \w+ \w+ -> (Flawed|Standard|Flawless|Perfect)", "Gem upgrades"),
    (r"Horadric Staff|Khalim|Token", "Quest items"),
)

# For the rest, the name of the result decides.
RESULT_GROUPS = (
    (r"Potion$", "Potions"),
    (r"(Ring|Amulet)$", "Rings and amulets"),
    (r"^(Arrows|Bolts|Javelins)$|Throwing Axe|Shield|Sword|Polearm", "Weapons, shields and arrows"),
)


def recipe_group(description: str, result: str) -> str:
    """Return the heading a recipe belongs under."""
    crafted = CRAFTED.match(result)
    if crafted:
        return f"Crafting: {crafted[1]}"
    checks = [(description, RECIPE_GROUPS), (result, RESULT_GROUPS)]
    matches = (
        name for text, groups in checks for pattern, name in groups if re.search(pattern, text)
    )
    return next(matches, "Other")


class CraftingLists:
    """Builds the affix and recipe lists of the page."""

    def __init__(self, text: StatText) -> None:
        """Use the tables behind the given formatter."""
        self.text = text
        self.game = text.game
        # Disabled recipes are not in the game.
        self.recipes = [r for r in self.game.table("cubemain") if r.get("enabled") == 1]

    def affixes(self) -> dict[str, list[Row]]:
        """List every affix that can appear, by prefix, suffix and automatic."""
        return {
            key: [
                self._affix(f"{key[0]}{i}", row)
                for i, row in enumerate(self.game.table(table))
                if row.get("spawnable") == 1 and row.get("frequency")
            ]
            for key, table in AFFIX_TABLES.items()
        }

    def _affix(self, affix_id: str, row: Row) -> Row:
        props = numbered(row, "mod{}code|mod{}param|mod{}min|mod{}max", 3)
        return {
            "id": affix_id,
            "name": self.game.text(row["Name"], row["Name"]),
            "text": ", ".join(self.text.lines(self.text.expand_all(props))),
            "level": row["level"],
            "max": row.get("maxlevel") or 0,
            "req": row.get("levelreq") or 0,
            "freq": row["frequency"],
            "group": row["group"],
            "rare": bool(row.get("rare")),
            "cls": row.get("classspecific"),
            "sockets": row["mod1code"] == "sock",
            "on": filled(row, "itype{}", 7),
            "not": filled(row, "etype{}", 5),
        }

    def trinkets(self) -> list[Row]:
        """List rings, amulets, jewels and charms: affix bases that are not weapons or armor."""
        out = []
        for code in TRINKETS:
            row = self.game.items[code]
            out.append(
                {
                    "code": code,
                    "name": row["name"],
                    "kind": "Jewelry and charms",
                    "is": self.game.lineage(row["type"]),
                    "qlvl": row["level"],
                    "level": 0,
                    "magic": 0,
                    "auto": None,
                    "cls": None,
                    "sockets": [0, 0, 0],
                    "rare": bool(self.game.types[row["type"]].get("Rare")),
                    "craft": code in CRAFTABLE_JEWELRY,
                }
            )
        return out

    def _ingredient(self, raw: str) -> str:
        """Name one "code,qualifier" input."""
        code = raw.strip('"').split(",")[0]
        return self.game.item_name(code) if code in self.game.items else self.game.text(code, code)

    def cube(self) -> list[Row]:
        """List the enabled cube recipes."""
        return [self._recipe(row) for row in self.recipes]

    def _recipe(self, row: Row) -> Row:
        description = re.sub(r"\s+", " ", row["description"])
        inputs, result = description.split(" -> ")
        if STALE in description:
            inputs = " + ".join(self._ingredient(x) for x in filled(row, "input {}", 7))
            result = self.game.text(row["output"], result)
        props = numbered(row, "mod {}|mod {} param|mod {} min|mod {} max", 5)
        return {
            "in": inputs,
            "out": result,
            "mods": self.text.lines(self.text.expand_all(props)),
            "group": recipe_group(description, result),
            "note": "Hell only" if row.get("min diff") == HELL_ONLY else None,
        }
