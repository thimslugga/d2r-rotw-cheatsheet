"""Areas, terror zones, classes and mercenaries for the page."""

from __future__ import annotations

from typing import TYPE_CHECKING

from gamedata import (
    CLASS_CODES,
    CLASS_NAMES,
    filled,
    GameDataError,
    read_json,
    TREES_PER_CLASS,
)

if TYPE_CHECKING:
    from gamedata import (
        GameData,
        Row,
    )

IMMUNITIES = {
    "ResPh": "Physical",
    "ResMa": "Magic",
    "ResFi": "Fire",
    "ResLi": "Lightning",
    "ResCo": "Cold",
    "ResPo": "Poison",
}
IMMUNE_AT = 100
NO_WAYPOINT = 255
# Tal Rasha's Tomb exists seven times; the first copy, 66, stands for all.
TOMB_COPIES = range(67, 73)
UBER_TRISTRAM = 136
DIFFICULTIES = ("Normal", "Nightmare", "Hell")
# hireling.txt rows for Lord of Destruction and later. Older rows describe classic games.
EXPANSION = 100
MAX_LEVEL = 99
# The hireling table counts gains per level in eighths.
PER_LEVEL_PARTS = 8
# Ethereal items need this much less Strength and Dexterity.
ETHEREAL_LESS = 10
FRAMES_PER_SECOND = 25
# The game waits this many seconds per unit of the "reset time in minutes" column.
SHRINE_RESET_UNIT = 48
GRAND_CHARM = "lcha"
MANA_POTIONS = ("mp1", "mp2", "mp3", "mp4", "mp5")
# monstats ids of the bosses in the chance to hit calculator. The game calls some by other names.
BOSSES = {
    "andariel": "Andariel",
    "duriel": "Duriel",
    "mephisto": "Mephisto",
    "diablo": "Diablo",
    "baalcrab": "Baal",
    "diabloclone": "Diablo Clone",
    "uberandariel": "Lilith",
    "uberduriel": "Uber Duriel",
    "uberizual": "Uber Izual",
    "ubermephisto": "Uber Mephisto",
    "uberdiablo": "Uber Diablo",
    "uberbaal": "Uber Baal",
}


class WorldLists:
    """Builds the lists about places and characters."""

    def __init__(self, game: GameData, curated: Row) -> None:
        """Combine the game tables with the curated directions and picks."""
        self.game = game
        self.curated = curated
        zones = read_json(game.root / "desecratedzones.json")
        self._terror: Row = zones["desecrated_zones"][0]
        self._monsters = {r["Id"]: r for r in game.table("monstats") if r.get("Id")}

    # Places

    def _immunities(self, level: Row) -> list[str]:
        """Return the immunities among an area's regular Hell monsters."""
        monsters = [self._monsters.get(m, {}) for m in filled(level, "nmon{}", 25)]
        return [
            name
            for column, name in IMMUNITIES.items()
            if any((m.get(f"{column}(H)") or 0) >= IMMUNE_AT for m in monsters)
        ]

    def zones(self) -> list[list[int]]:
        """Return the area numbers of each terror zone group."""
        return [
            [level["level_id"] for level in zone["levels"] if level["level_id"]]
            for zone in self._terror["zones"]
        ]

    def areas(self) -> list[Row]:
        """List the areas with levels, waypoint, directions and immunities.

        Raises:
            GameDataError: A curated direction names an area that does not exist.
        """
        zone_of = {area: i for i, areas in enumerate(self.zones()) for area in areas}
        rows = (r for r in self.game.table("levels") if r.get("Id") and r.get("LevelName"))
        out = [self._area(r, zone_of.get(r["Id"])) for r in rows if r["Id"] not in TOMB_COPIES]
        unknown = set(self.curated["directions"]) - {str(a["id"]) for a in out}
        if unknown:
            msg = f"directions for unknown level ids {unknown}"
            raise GameDataError(msg)
        return out

    def _area(self, row: Row, zone: int | None) -> Row:
        town = not row.get("MonLvlEx")
        suffix = " (Uber)" if row["Id"] == UBER_TRISTRAM else ""
        levels = [row.get(f"MonLvlEx{suffix}") for suffix in ("", "(N)", "(H)")]
        return {
            "id": row["Id"],
            "name": self.game.text(row["LevelName"], row["LevelName"]) + suffix,
            "act": row["Act"] + 1,
            "levels": None if town else levels,
            "wp": row.get("Waypoint", NO_WAYPOINT) != NO_WAYPOINT,
            "zone": zone,
            "dir": self.curated["directions"].get(str(row["Id"])),
            "immune": [] if town else self._immunities(row),
        }

    def terror(self) -> Row:
        """Return the terror zone rules and the Herald tiers."""
        rules = self._terror["game_difficulties"]["rotw"]
        limits = {name: rule["defaults"] for name, rule in rules.items() if isinstance(rule, dict)}
        tier_columns = (
            "herald_health_boost_percent",
            "herald_damage_boost_percent",
            "max_minions",
            "max_unique_mods",
        )
        return {
            "minutes": self._terror["zone_duration_minutes"],
            "boost": limits["hell"]["boost_level"],
            "xp": limits["hell"]["boost_experience_percent"],
            "bounds": {n: [x["bound_incl_min"], x["bound_incl_max"]] for n, x in limits.items()},
            "tiers": [[t[c] for c in tier_columns] for t in limits["hell"]["herald_tiers"]],
        }

    def bosses(self) -> list[Row]:
        """Return level, defense and drain of each boss in Normal, Nightmare and Hell."""
        by_level = {r["Level"]: r for r in self.game.table("monlvl")}
        out = []
        for boss, name in BOSSES.items():
            row = self._monsters[boss]
            levels = [row[f"Level{d}"] for d in ("", "(N)", "(H)")]
            defense = [
                by_level[level][f"L-AC{d}"] * row[f"AC{d}"] // 100
                for level, d in zip(levels, ("", "(N)", "(H)"), strict=True)
            ]
            drain = [row.get(f"Drain{d}") or 0 for d in ("", "(N)", "(H)")]
            out.append({"name": name, "level": levels, "defense": defense, "drain": drain})
        return out

    def shrines(self) -> list[Row]:
        """List the shrines in use with effect, duration and reset time in seconds.

        Raises:
            GameDataError: The curated effects and the game's shrines differ.
        """
        rows = {
            r["Name"].removesuffix(" Shrine"): r
            for r in self.game.table("shrines")
            if r.get("Name") and "Not Used" not in r["*Effect"]
        }
        effects = self.curated["shrines"]
        if set(rows) != set(effects):
            msg = f"shrines without an effect or game row: {set(rows) ^ set(effects)}"
            raise GameDataError(msg)
        return [
            {
                "name": name,
                "effect": effect,
                "lasts": rows[name].get("Duration in frames", 0) // FRAMES_PER_SECOND,
                "reset": rows[name].get("reset time in minutes", 0) * SHRINE_RESET_UNIT,
            }
            for name, effect in effects.items()
        ]

    # Characters

    def classes(self) -> list[Row]:
        """List the classes with starting values and gains."""
        codes = {name: code for code, name in CLASS_NAMES.items()}
        rows = (r for r in self.game.table("charstats") if r["class"] in codes)
        return [self._class(r, codes[r["class"]]) for r in rows]

    def _class(self, row: Row, code: str) -> Row:
        first = CLASS_CODES.index(code) * TREES_PER_CLASS

        def quarters(*columns: str) -> list[float]:
            return [row[c] / 4 for c in columns]

        return {
            "code": code,
            "name": row["class"],
            "str": row["str"],
            "dex": row["dex"],
            "vit": row["vit"],
            "int": row["int"],
            "life": row["vit"] + row["hpadd"],
            "mana": row["int"],
            "stamina": row["stamina"],
            "perLevel": quarters("LifePerLevel", "ManaPerLevel", "StaminaPerLevel"),
            "perPoint": quarters("LifePerVitality", "ManaPerMagic", "StaminaPerVitality"),
            "block": row["BlockFactor"],
            "tabs": self.game.trees[first : first + TREES_PER_CLASS],
        }

    def mana_recovery(self) -> Row:
        """Return what raises mana regeneration, and what each mana potion gives a Barbarian.

        Skills are [percent at level 1, percent per further level].
        """
        skills = {r["skill"]: r for r in self.game.table("skills") if r.get("skill")}
        shrines = {r["Name"]: r for r in self.game.table("shrines") if r.get("Name")}
        warmth, meditation = skills["Warmth"], skills["Meditation"]
        return {
            "warmth": [warmth["Param1"], warmth["Param2"]],
            "meditation": [meditation["Param3"], meditation["Param4"]],
            "shrine": shrines["Mana Recharge Shrine"]["Arg0"],
            "potions": [
                [self.game.item_name(code), self.game.items[code]["calc1"]] for code in MANA_POTIONS
            ],
        }

    def experience(self) -> list[list[int]]:
        """Return [level, total experience to leave it, experience rate in 1024ths]."""
        rows = (r for r in self.game.table("experience") if isinstance(r["Level"], int))
        return [
            [r["Level"], r["Amazon"], r["ExpRatio"]] for r in rows if 0 < r["Level"] < MAX_LEVEL
        ]

    def mercenaries(self) -> list[Row]:
        """List the mercenary kinds with the level they start at per difficulty."""
        merged: dict[tuple[int, str], Row] = {}
        for row in self.game.table("hireling"):
            if row.get("Version") != EXPANSION:
                continue
            skills = [self.game.skill(s)["name"] for s in filled(row, "Skill{}", 6)]
            fresh = {
                "act": row["Act"],
                # The table misspells the name.
                "name": row["Hireling"].replace("Sorceror", "Sorcerer"),
                "skills": skills,
                "difficulties": {},
            }
            levels = merged.setdefault((row["Act"], ",".join(skills)), fresh)["difficulties"]
            name = DIFFICULTIES[row["Difficulty"] - 1]
            levels[name] = min(row["Level"], levels.get(name, MAX_LEVEL))
        return list(merged.values())

    def mercenary_wear(self) -> list[Row]:
        """Return the level at which a mercenary has the attributes for each picked base.

        A level is None when the attributes are never enough. Every kind of one act has the same.
        """
        codes = {self.game.item_name(code): code for code in self.game.items}
        out = []
        for act, names in self.curated["mercWear"].items():
            for row in (self.game.items[codes[name]] for name in names):
                levels = [self._wear_level(int(act), row, less) for less in (0, ETHEREAL_LESS)]
                out.append({"act": int(act), "code": row["code"], "levels": levels})
        return out

    def _wear_level(self, act: int, item: Row, less: int) -> int | None:
        """Return the first level at which the mercenary of an act can wear an item."""
        brackets = [
            r
            for r in self.game.table("hireling")
            if r.get("Version") == EXPANSION and r["Act"] == act
        ]
        first = max(min(r["Level"] for r in brackets), item.get("levelreq") or 0)
        for level in range(first, MAX_LEVEL):
            row = max((r for r in brackets if r["Level"] <= level), key=lambda r: r["Level"])
            gained = level - row["Level"]
            if all(
                row[name] + gained * row[f"{name}/Lvl"] // PER_LEVEL_PARTS
                >= (item.get(column) or 0) - less
                for name, column in (("Str", "reqstr"), ("Dex", "reqdex"))
            ):
                return level
        return None

    def skillers(self) -> list[Row]:
        """List the grand charms that add to one skill tree."""
        out = []
        for row in self.game.table("magicprefix"):
            on_charm = row.get("itype1") == GRAND_CHARM and row.get("spawnable")
            if row.get("mod1code") != "skilltab" or not on_charm:
                continue
            tree = int(row["mod1param"])
            cls, name = CLASS_CODES[tree // TREES_PER_CLASS], self.game.trees[tree]
            out.append(
                {
                    "prefix": self.game.text(row["Name"], row["Name"]),
                    "tab": name,
                    "cls": cls,
                    "ilvl": row["level"],
                    "level": row["levelreq"],
                    "tier": self.curated["skillerTiers"].get(f"{name}|{cls}"),
                    "order": tree,
                }
            )
        return sorted(out, key=lambda s: s["order"])

    def belts(self) -> list[tuple[str, int]]:
        """Return each belt with its number of potion slots."""
        slots = self.game.table("belts")
        rows = (r for r in self.game.table("armor") if r.get("type") == "belt")
        found = {
            (self.game.item_name(r["code"]), slots[r["belt"]]["numboxes"])
            for r in rows
            if r.get("spawnable")
        }
        return sorted(found, key=lambda belt: (belt[1], belt[0]))

    def gamble(self) -> Row:
        """Return the gambling odds, in 100,000ths."""
        row = next(r for r in self.game.table("difficultylevels") if r["Name"] == "Hell")
        return {name: row[f"Gamble{name.capitalize()}"] for name in ("rare", "set", "unique")}
