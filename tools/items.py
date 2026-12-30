"""Runes, gems, runewords, base items, uniques and sets for the page."""

from __future__ import annotations

import re
from typing import TYPE_CHECKING

from gamedata import filled, GameDataError, read_json
from stats import numbered

if TYPE_CHECKING:
    from gamedata import Row
    from stats import Stat, StatText

GEM_KINDS = ("Amethyst", "Diamond", "Emerald", "Ruby", "Sapphire", "Skull", "Topaz")
GEM_TIERS = ("Chipped", "Flawed", "Standard", "Flawless", "Perfect")
RUNE_COUNT = 33
# The Countess rune classes "Runes 4", "Runes 8" and "Runes 12" end at these runes.
COUNTESS_BEST = (("Normal", 8), ("Nightmare", 16), ("Hell", 24))
RUNE_UPGRADE = re.compile(r"(\d) (\w+) Runes?(?: \+ 1 (.+?))? -> (\w+) Rune")

# Runeword base type: name on the page, and which of a rune's three effects applies.
RUNEWORD_BASES = {
    "tors": ("Body armor", "helm"),
    "helm": ("Helms", "helm"),
    "shld": ("Shields", "shield"),
    "head": ("Necromancer heads", "shield"),
    "grim": ("Grimoires", "shield"),
    "pala": ("Paladin shields", "shield"),
    "ashd": ("Paladin shields", "shield"),
    "weap": ("Weapons", "weapon"),
    "mele": ("Melee weapons", "weapon"),
    "miss": ("Bows and crossbows", "weapon"),
    "swor": ("Swords", "weapon"),
    "axe": ("Axes", "weapon"),
    "mace": ("Maces", "weapon"),
    "club": ("Clubs", "weapon"),
    "hamm": ("Hammers", "weapon"),
    "scep": ("Scepters", "weapon"),
    "staf": ("Staves", "weapon"),
    "wand": ("Wands", "weapon"),
    "pole": ("Polearms", "weapon"),
    "spea": ("Spears", "weapon"),
    "h2h": ("Claws", "weapon"),
    "knif": ("Daggers", "weapon"),
}
SLOTS = ("weapon", "helm", "shield")
TIER_COLUMNS = ("normcode", "ubercode", "ultracode")
# Body armor in the order of web/assets/armor-looks.webp, after a first column without armor.
ARMOR_LOOKS = (
    *("qui", "lea", "hla", "stu", "rng", "scl", "brs", "chn"),
    *("spl", "ltp", "fld", "plt", "gth", "ful", "aar"),
)
THROWING_POTION = "tpot"

COLOSSAL_JEWEL = "cjw"
CRAFTED_SUNDER = "cs2"
# Uniques that never drop as such but can be obtained.
SPECIAL_SOURCES = {COLOSSAL_JEWEL: "Colossal Ancients", CRAFTED_SUNDER: "Horadric Cube"}
LATENT_SUNDER_SOURCE = "Hell: Heralds, or any monster with item level 75+"
# Warlord's Glory: in the game files everywhere, but nothing drops it.
CHINA_ONLY_SOURCE = "the Chinese edition only"
ORIGINAL_SUNDER_SOURCE = (
    "terrorized Hell champions, uniques and bosses, without Reign of the Warlock"
)
# Only Hell Bovines drop this set, so it never competes with other set items.
COW_SET = "Cow King's Leathers"
# setitems.txt "add func": bonuses depend on how many set items are worn.
BONUS_BY_COUNT = 2


def treasure_class(row: Row) -> int | None:
    """Return the treasure class of a base: its level rounded up to a multiple of three."""
    return -(-row["level"] // 3) * 3 if row.get("level") else None


def tier(row: Row) -> int:
    """Return 0 for a normal base, 1 for exceptional, 2 for elite."""
    return next((i for i, c in enumerate(TIER_COLUMNS) if row.get(c) == row["code"]), 0)


def defense_mods(stats: list[Stat]) -> Row:
    """Return the numbers the defense calculator needs."""

    def total(name: str) -> list[float]:
        found = [s for s in stats if s.name == name]
        return [sum(s.lo for s in found), sum(s.hi for s in found)]

    names = {s.name for s in stats}
    ethereal = "can"
    if "#ethereal" in names:
        ethereal = "always"
    elif "#indestructible" in names:
        ethereal = "never"
    return {
        "ed": total("item_armor_percent"),
        "flat": total("armorclass"),
        "perLevel": total("item_armor_perlevel"),
        "eth": ethereal,
    }


def facet_hint(lines: list[str]) -> str:
    """Tell apart the eight Rainbow Facets, which share one name."""
    text = " ".join(lines)
    elements = ("Cold", "Fire", "Lightning", "Poison")
    element = next(e for e in elements if f"to {e} Skill Damage" in text)
    return f"{element}, {'death' if 'when you Die' in text else 'level-up'}"


def unique_source(row: Row) -> str | None:
    """Say where a unique comes from when it is not an ordinary drop."""
    if row["index"].startswith("PreCrafted"):
        return LATENT_SUNDER_SOURCE
    if row.get("code") in SPECIAL_SOURCES:
        return SPECIAL_SOURCES[row["code"]]
    if str(row.get("prop1")).startswith("pierce-immunity-"):
        return ORIGINAL_SUNDER_SOURCE
    return None


def drop_weight(row: Row) -> int:
    """Return the weight of a unique or set item among those of the same base, 0 for no drop."""
    return max(row.get("rarity") or 0, 1) if row.get("spawnable") else 0


class ItemLists:
    """Builds the item lists of the page."""

    def __init__(self, text: StatText, curated: Row) -> None:
        """Combine the game tables with the curated picks."""
        self.text = text
        self.game = text.game
        self.curated = curated

    def season_tag(self, row: Row) -> str | None:
        """Mark items whose current version is limited to the ladder and offline play."""
        season = self.curated["season"]["ladder"]
        return f"S{season}" if row.get("firstLadderSeason") == season else None

    # Runes, gems and runewords

    def socket_stats(self, code: str, slot: str) -> list[Stat]:
        """Return what a rune or gem gives in a weapon, helm (or armor) or shield."""
        columns = "|".join(f"{slot}Mod{{}}{part}" for part in ("Code", "Param", "Min", "Max"))
        return self.text.expand_all(numbered(self.game.gems[code], columns, 3))

    def _socket_text(self, code: str) -> Row:
        return {slot: self.text.lines(self.socket_stats(code, slot)) for slot in SLOTS}

    def rune_name(self, code: str) -> str:
        """Return a rune's short name, for example "Ber"."""
        return self.game.items[code]["name"].replace(" Rune", "")

    def _rune_level(self, code: str) -> int:
        row = self.game.items[code]
        return row.get("levelreq") or row["level"]

    def runes(self, recipes: list[Row]) -> list[Row]:
        """List all runes with their effects, upgrade recipe and sources."""
        upgrades = {}
        for recipe in recipes:
            match = RUNE_UPGRADE.fullmatch(recipe["description"])
            if match:
                upgrades[match[2]] = {"count": int(match[1]), "gem": match[3], "to": match[4]}
        out = []
        for i, chest in zip(range(1, RUNE_COUNT + 1), self.curated["runeChestAct"], strict=True):
            code = f"r{i:02d}"
            name = self.rune_name(code)
            out.append(
                {
                    "id": code,
                    "name": name,
                    "level": self._rune_level(code),
                    **self._socket_text(code),
                    "up": upgrades.get(name),
                    "chest": chest,
                    "countess": next((d for d, best in COUNTESS_BEST if i <= best), None),
                }
            )
        return out

    def gems(self) -> list[Row]:
        """List the gem kinds with their five qualities."""
        by_name = {self.game.items[code]["name"]: code for code in self.game.gems}

        def quality(kind: str, name: str) -> Row:
            code = by_name.get(f"{name} {kind}") or by_name[kind]
            level = self.game.items[code].get("levelreq") or 1
            return {"tier": name, "level": level, **self._socket_text(code)}

        return [{"name": k, "tiers": [quality(k, t) for t in GEM_TIERS]} for k in GEM_KINDS]

    def runewords(self) -> list[Row]:
        """List the enabled runewords, with totals that include the runes.

        Raises:
            GameDataError: The curated list names a runeword that does not exist.
        """
        lod = read_json(self.game.root / "base" / "runes.json").values()
        lod_names = {r["*Rune Name"] for r in lod if r.get("complete")}
        top = set(self.curated["topRunewords"])
        rows = [r for r in self.game.table("runes") if r.get("complete") == 1]
        out = [self._runeword(r, lod_names, top) for r in rows]
        missing = top - {r["name"] for r in out}
        if missing:
            msg = f"curated top runewords not in the game data: {missing}"
            raise GameDataError(msg)
        return sorted(out, key=lambda r: r["name"])

    def _runeword(self, row: Row, lod_names: set[str], top: set[str]) -> Row:
        name = self.game.text(row["Name"], row["*Rune Name"])
        codes = filled(row, "Rune{}", 6)
        types = filled(row, "itype{}", 6)
        own = self.text.expand_all(numbered(row, "T1Code{}|T1Param{}|T1Min{}|T1Max{}", 7))
        variants = []
        for slot in dict.fromkeys(RUNEWORD_BASES[t][1] for t in types):
            stats = own + [s for code in codes for s in self.socket_stats(code, slot)]
            fitting = [t for t in types if RUNEWORD_BASES[t][1] == slot]
            variants.append(
                {
                    "on": ", ".join(RUNEWORD_BASES[t][0] for t in fitting),
                    "stats": self.text.lines(stats),
                    "def": None if slot == "weapon" else defense_mods(stats),
                    "types": fitting,
                }
            )
        return {
            "name": name,
            "runes": [self.rune_name(c) for c in codes],
            "types": types,
            "on": [RUNEWORD_BASES[t][0] for t in types],
            "level": max(self._rune_level(c) for c in codes),
            "former": self.curated["formerNames"].get(name),
            "variants": variants,
            "tag": self.season_tag(row),
            "rotw": row["*Rune Name"] not in lod_names,
            "top": name in top,
        }

    # Base items

    def bases(self) -> list[Row]:
        """List the weapons and armor that can drop."""
        return [
            self._base(row, table)
            for table in ("weapons", "armor")
            for row in self.game.table(table)
            if row.get("code") and row.get("spawnable") == 1 and row.get("normcode")
            if row["type"] != THROWING_POTION
        ]

    def armor_looks(self) -> list[list[str]]:
        """Name the normal, exceptional and elite armor behind each column of the picture."""
        rows = (self.game.items[code] for code in ARMOR_LOOKS)
        return [[self.game.item_name(row[column]) for column in TIER_COLUMNS] for row in rows]

    def _sockets(self, row: Row) -> list[int]:
        """Return the sockets Larzuk gives at item level 1-25, 26-40 and 41+."""
        if not row.get("hasinv"):
            return [0, 0, 0]
        kind = self.game.types[row["type"]]
        limits = (kind.get(f"MaxSockets{i}") or 0 for i in (1, 2, 3))
        return [min(row.get("gemsockets") or 0, limit) for limit in limits]

    def _base(self, row: Row, table: str) -> Row:
        better = (row.get("ubercode"), row.get("ultracode"))[tier(row) :]
        item = {
            "code": row["code"],
            "name": self.game.item_name(row["code"]),
            "kind": self.game.item_kind(row["code"]),
            "type": row["type"],
            "tier": tier(row),
            "family": row["normcode"],
            "qlvl": row["level"],
            "tc": treasure_class(row),
            "level": row.get("levelreq") or 0,
            "str": row.get("reqstr") or 0,
            "dex": row.get("reqdex") or 0,
            "sockets": self._sockets(row),
            "cls": self.game.type_class(row["type"]),
            "slot": table,
            "is": self.game.lineage(row["type"]),
            "magic": row.get("magic lvl") or 0,
            "auto": row.get("auto prefix"),
            "up": [code for code in better if code in self.game.items],
        }
        return item | (self._weapon(row) if table == "weapons" else self._armor(row))

    @staticmethod
    def _weapon(row: Row) -> Row:
        def dealt(low: str, high: str) -> list[int] | None:
            return [row[low], row[high]] if row.get(high) else None

        return {
            "wsm": row.get("speed") or 0,
            "wc": row.get("wclass"),
            "wc2": row.get("2handedwclass"),
            "one": dealt("mindam", "maxdam"),
            "two": dealt("2handmindam", "2handmaxdam"),
            "throw": dealt("minmisdam", "maxmisdam"),
            "range": (row.get("rangeadder") or 0) + 1,
        }

    @staticmethod
    def _armor(row: Row) -> Row:
        return {
            "def": [row["minac"], row["maxac"]],
            "block": row.get("block") or 0,
            "weight": row.get("speed") or 0,
        }

    # Uniques and sets

    def _item(self, row: Row, code: str, stats: list[Stat]) -> Row:
        base = self.game.items[code]
        return {
            "name": self.game.text(row["index"], row["index"]),
            "code": code,
            "base": self.game.item_name(code),
            "tier": tier(base),
            "qlvl": row.get("lvl") or 0,
            "level": row.get("lvl req") or 0,
            "tc": treasure_class(base) if base.get("normcode") else None,
            "stats": self.text.lines(stats),
            "tag": self.season_tag(row),
            "def": defense_mods(stats) if base.get("maxac") else None,
        }

    def uniques(self) -> list[Row]:
        """List the uniques that players can own, without quest items."""
        out: list[Row] = []
        for row in self.game.table("uniqueitems"):
            code = row.get("code")
            source = unique_source(row)
            # Quest items have level 0.
            if not code or not (row.get("spawnable") == 1 or source) or not row.get("lvl"):
                continue
            stats = self.text.expand_all(numbered(row, "prop{}|par{}|min{}|max{}", 12))
            weight = drop_weight(row)
            details = {"kind": self.game.item_kind(code), "source": source, "weight": weight}
            out.append(self._item(row, code, stats) | details)
        names = [u["name"] for u in out]
        for unique, name in zip(out, names, strict=True):
            if names.count(name) > 1:
                unique["name"] = f"{name} ({facet_hint(unique['stats'])})"
        return sorted(out, key=lambda u: u["name"])

    def _bonuses(self, row: Row, columns: str, steps: range) -> dict[int, list[str]]:
        """Read set bonuses, which come in pairs of columns that end in "a" and "b"."""
        out = {}
        for step in steps:
            props = [p for x in "ab" for p in numbered(row, columns.replace("#", f"{step}{x}"), 1)]
            if props:
                out[step] = self.text.lines(self.text.expand_all(props))
        return out

    def _set_item(self, row: Row) -> Row:
        stats = self.text.expand_all(numbered(row, "prop{}|par{}|min{}|max{}", 9))
        bonuses = self._bonuses(row, "aprop#|apar#|amin#|amax#", range(1, 6))
        by_count = row.get("add func") == BONUS_BY_COUNT
        partial = [
            [f"{step + 1} items" if by_count else "with a specific partner item", lines]
            for step, lines in bonuses.items()
        ]
        source = None if row.get("spawnable") else CHINA_ONLY_SOURCE
        return self._item(row, row["item"], stats) | {
            "partial": partial,
            "source": source,
            "weight": 0 if row["set"] == COW_SET else drop_weight(row),
        }

    def sets(self) -> list[Row]:
        """List the sets with their items and bonuses."""
        classes = self.curated.get("setClasses", {})
        members: dict[str, list[Row]] = {}
        for row in self.game.table("setitems"):
            if row.get("item"):
                members.setdefault(row["set"], []).append(self._set_item(row))
        out = []
        for row in self.game.table("sets"):
            if row["index"] not in members:
                continue
            bonuses = self._bonuses(row, "PCode#|PParam#|PMin#|PMax#", range(2, 6))
            full = self.text.expand_all(numbered(row, "FCode{}|FParam{}|FMin{}|FMax{}", 8))
            out.append(
                {
                    "name": self.game.text(row["index"], row["name"]),
                    "items": members[row["index"]],
                    "partial": [[f"{step} items", lines] for step, lines in bonuses.items()],
                    "full": self.text.lines(full),
                    "cls": classes.get(row["index"], row.get("UIClass")),
                }
            )
        return sorted(out, key=lambda s: s["name"])
