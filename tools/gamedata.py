"""Load the extracted game tables (blizzhackers/d2data) and look things up in them."""

from __future__ import annotations

import json
from pathlib import Path
import re
from typing import Any, TYPE_CHECKING

if TYPE_CHECKING:
    from collections.abc import Iterator

type Row = dict[str, Any]

ROOT = Path(__file__).resolve().parent.parent
GAME_TABLES = ROOT / "sources" / "d2data" / "json"

CLASS_NAMES = {
    "ama": "Amazon",
    "sor": "Sorceress",
    "nec": "Necromancer",
    "pal": "Paladin",
    "bar": "Barbarian",
    "dru": "Druid",
    "ass": "Assassin",
    "war": "Warlock",
}
# In the order the game numbers the classes and their skill trees.
CLASS_CODES = list(CLASS_NAMES)
TREES_PER_CLASS = 3
PARENT_COLUMNS = ("Equiv1", "Equiv2")


class GameDataError(ValueError):
    """The game tables or the curated data hold something the build does not understand."""


def read_json(path: Path) -> Any:  # ruff: ignore[any-type] - the shape depends on the file
    """Parse one UTF-8 JSON file."""
    return json.loads(path.read_text(encoding="utf-8"))


def clean(text: str) -> str:
    """Remove color codes and grammar markers from a localized string."""
    text = re.sub(r"\u00ffc.", "", text)
    text = re.sub(r"\[(ms|fs|ns|pl|mp|fp|np)\]", "", text)
    return text.replace("\u2019", "'").replace("\r", "").strip()


def filled(row: Row, column: str, last: int) -> list[Any]:
    """Return the non-empty cells of numbered columns, for example "itype{}" from 1 to last."""
    return [row[column.format(i)] for i in range(1, last + 1) if row.get(column.format(i))]


class GameData:
    """The game tables, with indexes by code and localized names."""

    def __init__(self, root: Path = GAME_TABLES) -> None:
        """Read and index the tables below root."""
        self.root = root
        self.strings: dict[str, str] = read_json(root / "allstrings-eng.json")
        self.props = self._by("properties", "code", lower=True)
        self.groups = self._by("propertygroups", "code", lower=True)
        self.stats = self._by("itemstatcost", "Stat")
        self.types = self._by("itemtypes", "Code")
        self.gems = self._by("gems", "code")
        self.items = self._by("weapons", "code") | self._by("armor", "code")
        self.items |= self._by("misc", "code")
        self.monsters = {r["*hcIdx"]: r for r in self.table("monstats") if "*hcIdx" in r}
        self.skills = self._index_skills()
        self.trees = self._tree_names()

    def table(self, name: str) -> list[Row]:
        """Return the rows of one table."""
        data = read_json(self.root / f"{name}.json")
        return list(data.values()) if isinstance(data, dict) else data

    def _by(self, table: str, column: str, *, lower: bool = False) -> dict[str, Row]:
        rows = (r for r in self.table(table) if r.get(column))
        return {r[column].lower() if lower else r[column]: r for r in rows}

    def text(self, key: object, default: str | None = None) -> str:
        """Return the English text for a string key.

        Raises:
            GameDataError: The key is unknown and there is no default.
        """
        value = self.strings.get(str(key))
        if value:
            return clean(value)
        if default is None:
            msg = f"no display string for {key!r}"
            raise GameDataError(msg)
        return default

    def _index_skills(self) -> dict[str, Row]:
        """Index skills by number and by lowercase internal name; tables use both."""
        described = self._by("skilldesc", "skilldesc")
        out: dict[str, Row] = {}
        for row in self.table("skills"):
            if not row.get("skill"):
                continue
            key = described.get(row.get("skilldesc", ""), {}).get("str name")
            entry = {"name": self.text(key, row["skill"]), "cls": row.get("charclass")}
            out[str(row["*Id"])] = entry
            out[row["skill"].lower()] = entry
        return out

    def skill(self, ref: object) -> Row:
        """Return the name and class of a skill given by number or internal name.

        Raises:
            GameDataError: There is no such skill.
        """
        found = self.skills.get(str(ref).lower())
        if not found:
            msg = f"unknown skill {ref!r}"
            raise GameDataError(msg)
        return found

    def _tree_names(self) -> list[str]:
        by_class = self._by("charstats", "class")
        return [
            re.sub(r"^\+?%\+?d to ", "", self.text(by_class[name][f"StrSkillTab{i}"]))
            for name in CLASS_NAMES.values()
            for i in range(1, TREES_PER_CLASS + 1)
        ]

    def item_name(self, code: str) -> str:
        """Return the display name of a base item."""
        row = self.items[code]
        return self.text(row.get("namestr"), row["name"])

    def item_kind(self, code: str) -> str:
        """Return the item type name of a base item."""
        return self.types[self.items[code]["type"]]["ItemType"]

    def _parents(self, type_code: str) -> Iterator[str]:
        row = self.types.get(type_code) or {}
        return (row[column] for column in PARENT_COLUMNS if row.get(column))

    def lineage(self, type_code: str) -> list[str]:
        """Return an item type and all types it counts as."""
        return [type_code] + [a for p in self._parents(type_code) for a in self.lineage(p)]

    def type_class(self, type_code: str) -> str | None:
        """Return the class code an item type is limited to, if any."""
        own = (self.types.get(type_code) or {}).get("Class")
        if own:
            return own
        return next((c for p in self._parents(type_code) if (c := self.type_class(p))), None)
