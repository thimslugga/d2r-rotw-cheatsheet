"""Build dist/index.html, one self-contained page, from the game tables, the curated data and the web sources."""

from __future__ import annotations

import base64
import json
import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from gamedata import CLASS_CODES, CLASS_NAMES, GameData, Stat

ROOT = Path(__file__).resolve().parent.parent
GAME = ROOT / "sources" / "d2data" / "json"
ICONS = ROOT / "sources" / "original"
TIERS = ["Normal", "Exceptional", "Elite"]
GEM_KINDS = ["Amethyst", "Diamond", "Emerald", "Ruby", "Sapphire", "Skull", "Topaz"]
GEM_TIERS = ["Chipped", "Flawed", "Standard", "Flawless", "Perfect"]

RUNEWORD_BASES = {
    "tors": ("Body armor", "helm"), "helm": ("Helms", "helm"), "shld": ("Shields", "shield"),
    "head": ("Necromancer heads", "shield"), "grim": ("Grimoires", "shield"), "pala": ("Paladin shields", "shield"), "ashd": ("Paladin shields", "shield"),
    "weap": ("Weapons", "weapon"), "mele": ("Melee weapons", "weapon"), "miss": ("Bows and crossbows", "weapon"),
    "swor": ("Swords", "weapon"), "axe": ("Axes", "weapon"), "mace": ("Maces", "weapon"), "club": ("Clubs", "weapon"),
    "hamm": ("Hammers", "weapon"), "scep": ("Scepters", "weapon"), "staf": ("Staves", "weapon"), "wand": ("Wands", "weapon"),
    "pole": ("Polearms", "weapon"), "spea": ("Spears", "weapon"), "h2h": ("Claws", "weapon"), "knif": ("Daggers", "weapon"),
}
IMMUNITIES = [("ResPh", "Physical"), ("ResMa", "Magic"), ("ResFi", "Fire"), ("ResLi", "Lightning"), ("ResCo", "Cold"), ("ResPo", "Poison")]


def numbered(row: dict, code: str, param: str, lo: str, hi: str, count: int):
    for i in range(1, count + 1):
        if row.get(code.format(i)):
            yield row[code.format(i)], row.get(param.format(i)), row.get(lo.format(i)), row.get(hi.format(i))


def season_tag(row: dict) -> str | None:
    """Items reworked for the current season differ online between ladder and non-ladder."""
    return "S16" if row.get("firstLadderSeason") == CURRENT_SEASON else None


CURATED = json.loads((ROOT / "data" / "curated.json").read_text(encoding="utf-8"))
CURRENT_SEASON = CURATED["season"]["ladder"]


class Builder:
    def __init__(self) -> None:
        self.g = GameData(GAME)
        self.gems = {r["code"]: r for r in self.g.table("gems") if r.get("code")}
        self.recipes = [r for r in self.g.table("cubemain") if r.get("enabled") == 1]

    def stats(self, triples) -> list[Stat]:
        return [s for t in triples for s in self.g.expand(*t)]

    # -- runes, gems, runewords ----------------------------------------------

    def socket_stats(self, code: str, slot: str) -> list[Stat]:
        prefix = f"{slot}Mod{{}}"
        return self.stats(numbered(self.gems[code], prefix + "Code", prefix + "Param", prefix + "Min", prefix + "Max", 3))

    def socket_text(self, code: str) -> dict:
        return {slot: self.g.lines(self.socket_stats(code, slot)) for slot in ("weapon", "helm", "shield")}

    def rune_name(self, code: str) -> str:
        return self.g.items[code]["name"].replace(" Rune", "")

    def runes(self) -> list[dict]:
        upgrade = {}
        for r in self.recipes:
            m = re.fullmatch(r"(\d) (\w+) Runes?(?: \+ 1 (.+?))? -> (\w+) Rune", r["description"])
            if m:
                upgrade[m.group(2)] = {"count": int(m.group(1)), "gem": m.group(3), "to": m.group(4)}
        out = []
        for i in range(1, 34):
            code = f"r{i:02d}"
            item = self.g.items[code]
            name = self.rune_name(code)
            out.append({
                "id": code, "name": name, "level": item.get("levelreq") or item.get("level"), **self.socket_text(code),
                "up": upgrade.get(name), "chest": CURATED["runeChestAct"][i - 1], "countess": self.countess(i),
            })
        return out

    @staticmethod
    def countess(index: int) -> str | None:
        """Countess Rune classes roll "Runes 4", "Runes 8" and "Runes 12", which end at runes 8, 16 and 24."""
        return next((name for name, top in (("Normal", 8), ("Nightmare", 16), ("Hell", 24)) if index <= top), None)

    def gem_table(self) -> list[dict]:
        by_name = {r["name"]: r for r in self.g.items.values() if r["code"] in self.gems}
        out = []
        for kind in GEM_KINDS:
            tiers = []
            for tier in GEM_TIERS:
                row = by_name.get(f"{tier} {kind}") or by_name[kind]
                tiers.append({"tier": tier, "level": row.get("levelreq") or 1, **self.socket_text(row["code"])})
            out.append({"name": kind, "tiers": tiers})
        return out

    def runewords(self) -> list[dict]:
        base = {r["*Rune Name"] for r in json.loads((GAME / "base" / "runes.json").read_text()).values() if r.get("complete")}
        top = set(CURATED["topRunewords"])
        out = []
        for r in self.g.table("runes"):
            if r.get("complete") != 1:
                continue
            name = self.g.text(r["Name"], r["*Rune Name"])
            runes = [r[f"Rune{i}"] for i in range(1, 7) if r.get(f"Rune{i}")]
            types = [r[f"itype{i}"] for i in range(1, 7) if r.get(f"itype{i}")]
            own = self.stats(numbered(r, "T1Code{}", "T1Param{}", "T1Min{}", "T1Max{}", 7))
            variants = []
            for slot in dict.fromkeys(RUNEWORD_BASES[t][1] for t in types):
                socketed = [s for code in runes for s in self.socket_stats(code, slot)]
                labels = [RUNEWORD_BASES[t][0] for t in types if RUNEWORD_BASES[t][1] == slot]
                variants.append({"on": ", ".join(labels), "stats": self.g.lines(own + socketed), "def": None if slot == "weapon" else defense_mods(own + socketed),
                                 "types": [t for t in types if RUNEWORD_BASES[t][1] == slot]})
            out.append({
                "name": name, "runes": [self.rune_name(c) for c in runes], "types": types,
                "on": [RUNEWORD_BASES[t][0] for t in types],
                "level": max(self.g.items[c].get("levelreq") or self.g.items[c]["level"] for c in runes),
                "variants": variants, "tag": season_tag(r), "rotw": r["*Rune Name"] not in base, "top": name in top,
            })
        missing = top - {r["name"] for r in out}
        if missing:
            raise ValueError(f"curated top runewords not in the game data: {missing}")
        return sorted(out, key=lambda r: r["name"])

    # -- items -----------------------------------------------------------------

    def tier(self, row: dict) -> int:
        for i, key in enumerate(("normcode", "ubercode", "ultracode")):
            if row.get(key) == row["code"]:
                return i
        return 0

    def sockets(self, row: dict) -> list[int]:
        """Sockets from Larzuk at item level 1-25, 26-40 and 41+."""
        if not row.get("hasinv"):
            return [0, 0, 0]
        kind = self.g.types[row["type"]]
        return [min(row.get("gemsockets") or 0, kind.get(f"MaxSockets{i}") or 0) for i in (1, 2, 3)]

    def type_class(self, code: str) -> str | None:
        kind = self.g.types.get(code) or {}
        if kind.get("Class"):
            return kind["Class"]
        return next((c for k in ("Equiv1", "Equiv2") if kind.get(k) and (c := self.type_class(kind[k]))), None)

    def ancestors(self, code: str) -> list[str]:
        kind = self.g.types.get(code) or {}
        return [code] + [a for k in ("Equiv1", "Equiv2") if kind.get(k) for a in self.ancestors(kind[k])]

    def treasure_class(self, row: dict) -> int | None:
        return -(-row["level"] // 3) * 3 if row.get("level") else None

    def bases(self) -> list[dict]:
        out = []
        for table in ("weapons", "armor"):
            for r in self.g.table(table):
                if not r.get("code") or r.get("spawnable") != 1 or not r.get("normcode") or r["type"] == "tpot":
                    continue
                item = {
                    "code": r["code"], "name": self.g.item_name(r["code"]), "kind": self.g.types[r["type"]]["ItemType"],
                    "type": r["type"], "tier": self.tier(r), "family": r["normcode"], "qlvl": r["level"], "tc": self.treasure_class(r),
                    "level": r.get("levelreq") or 0, "str": r.get("reqstr") or 0, "dex": r.get("reqdex") or 0,
                    "sockets": self.sockets(r), "cls": self.type_class(r["type"]), "slot": table,
                    "is": self.ancestors(r["type"]), "magic": r.get("magic lvl") or 0, "auto": r.get("auto prefix"),
                    "up": [c for c in (r.get("ubercode"), r.get("ultracode"))[self.tier(r):] if c in self.g.items],
                }
                if table == "weapons":
                    item |= {
                        "wsm": r.get("speed") or 0, "wc": r.get("wclass"), "wc2": r.get("2handedwclass"),
                        "one": [r["mindam"], r["maxdam"]] if r.get("maxdam") else None,
                        "two": [r["2handmindam"], r["2handmaxdam"]] if r.get("2handmaxdam") else None,
                        "throw": [r["minmisdam"], r["maxmisdam"]] if r.get("maxmisdam") else None,
                        "range": (r.get("rangeadder") or 0) + 1,
                    }
                else:
                    item |= {"def": [r["minac"], r["maxac"]], "block": r.get("block") or 0, "weight": r.get("speed") or 0}
                out.append(item)
        return out

    def item_row(self, r: dict, code: str, stats: list[Stat], **extra) -> dict:
        base = self.g.items[code]
        return {
            "name": self.g.text(r["index"], r["index"]), "code": code, "base": self.g.item_name(code), "tier": self.tier(base),
            "qlvl": r.get("lvl") or 0, "level": r.get("lvl req") or 0, "tc": self.treasure_class(base) if base.get("normcode") else None,
            "stats": self.g.lines(stats), "tag": season_tag(r), "def": self.defense_mods(code, stats), **extra,
        }

    def defense_mods(self, code: str, stats: list[Stat]) -> dict | None:
        """Numbers for the defense calculator; None for items without defense."""
        return defense_mods(stats) if self.g.items[code].get("maxac") else None

    def uniques(self) -> list[dict]:
        out = []
        for r in self.g.table("uniqueitems"):
            code = r.get("code")
            obtainable = r.get("spawnable") == 1 or code in ("cjw", "cs2")
            if not code or not obtainable or not r.get("lvl"):  # level 0 marks quest items
                continue
            stats = self.stats(numbered(r, "prop{}", "par{}", "min{}", "max{}", 12))
            source = {"cjw": "Colossal Ancients", "cs2": "Horadric Cube"}.get(code)
            if r["index"].startswith("PreCrafted"):
                source = "Hell: Heralds, or any monster with item level 75+"
            out.append(self.item_row(r, code, stats, kind=self.g.types[self.g.items[code]["type"]]["ItemType"], source=source))
        names = [u["name"] for u in out]
        for u in out:
            if names.count(u["name"]) > 1:
                u["name"] += " (" + self.facet_hint(u["stats"]) + ")"
        return sorted(out, key=lambda u: u["name"])

    @staticmethod
    def facet_hint(stats: list[str]) -> str:
        text = " ".join(stats)
        element = next(e for e in ("Cold", "Fire", "Lightning", "Poison") if f"to {e} Skill Damage" in text)
        return f"{element}, {'death' if 'when you Die' in text else 'level-up'}"

    def sets(self) -> list[dict]:
        members: dict[str, list[dict]] = {}
        for r in self.g.table("setitems"):
            if not r.get("item"):
                continue
            stats = self.stats(numbered(r, "prop{}", "par{}", "min{}", "max{}", 9))
            partial = []
            for i in range(1, 6):
                bonus = []
                for x in "ab":
                    if r.get(f"aprop{i}{x}"):
                        bonus += self.g.expand(r[f"aprop{i}{x}"], r.get(f"apar{i}{x}"), r.get(f"amin{i}{x}"), r.get(f"amax{i}{x}"))
                if bonus:
                    when = f"{i + 1} items" if r.get("add func") == 2 else "with a specific partner item"
                    partial.append([when, self.g.lines(bonus)])
            members.setdefault(r["set"], []).append(self.item_row(r, r["item"], stats, partial=partial))
        out = []
        for r in self.g.table("sets"):
            if r["index"] not in members:
                continue
            partial = []
            for n in range(2, 6):
                bonus = []
                for x in "ab":
                    if r.get(f"PCode{n}{x}"):
                        bonus += self.g.expand(r[f"PCode{n}{x}"], r.get(f"PParam{n}{x}"), r.get(f"PMin{n}{x}"), r.get(f"PMax{n}{x}"))
                if bonus:
                    partial.append([f"{n} items", self.g.lines(bonus)])
            full = self.stats(numbered(r, "FCode{}", "FParam{}", "FMin{}", "FMax{}", 8))
            out.append({
                "name": self.g.text(r["index"], r["name"]), "items": members[r["index"]], "partial": partial,
                "full": self.g.lines(full), "cls": r.get("UIClass"),
            })
        return sorted(out, key=lambda s: s["name"])

    # -- affixes ---------------------------------------------------------------------

    def affixes(self) -> dict:
        out = {}
        for key, table in (("prefixes", "magicprefix"), ("suffixes", "magicsuffix"), ("automatic", "automagic")):
            out[key] = []
            for i, r in enumerate(self.g.table(table)):
                if r.get("spawnable") != 1 or not r.get("frequency"):
                    continue
                stats = self.stats(numbered(r, "mod{}code", "mod{}param", "mod{}min", "mod{}max", 3))
                out[key].append({
                    "id": f"{key[0]}{i}", "name": self.g.text(r["Name"], r["Name"]), "text": ", ".join(self.g.lines(stats)), "level": r["level"],
                    "max": r.get("maxlevel") or 0, "req": r.get("levelreq") or 0, "freq": r["frequency"], "group": r["group"], "rare": bool(r.get("rare")),
                    "cls": r.get("classspecific"), "sockets": r["mod1code"] == "sock",
                    "on": [r[f"itype{n}"] for n in range(1, 8) if r.get(f"itype{n}")], "not": [r[f"etype{n}"] for n in range(1, 6) if r.get(f"etype{n}")],
                })
        return out

    def trinkets(self) -> list[dict]:
        """Rings, amulets, jewels and charms: affix bases that are neither weapon nor armor."""
        out = []
        for code in ("amu", "rin", "jew", "cm1", "cm2", "cm3"):
            r = self.g.items[code]
            kind = self.g.types[r["type"]]
            out.append({"code": code, "name": r["name"], "kind": "Jewelry and charms", "is": self.ancestors(r["type"]), "qlvl": r["level"], "level": 0,
                        "magic": 0, "auto": None, "cls": None, "sockets": [0, 0, 0], "rare": bool(kind.get("Rare")), "craft": code in ("amu", "rin")})
        return out

    # -- cube ---------------------------------------------------------------------

    def ingredient(self, raw: str) -> str:
        """Name one "code,qualifier" input, for recipes whose description text is out of date."""
        code = raw.strip('"').split(",")[0]
        if code in self.g.items:
            return self.g.text(self.g.items[code].get("namestr"), self.g.items[code]["name"])
        return self.g.text(code, code)

    def cube(self) -> list[dict]:
        out = []
        for r in self.recipes:
            text = re.sub(r"\s+", " ", r["description"])
            parts, result = text.split(" -> ")
            if "Uber Ancient" in text:
                inputs = [r[f"input {i}"] for i in range(1, 8) if r.get(f"input {i}")]
                parts = " + ".join(self.ingredient(x) for x in inputs)
                if r["output"] in ("Crafted " + n for n in ("Black Cleft", "Bone Break", "Cold Rupture", "Crack of the Heavens", "Flame Rift", "Rotting Fissure")):
                    result = self.g.text(r["output"])
            crafted = re.match(r"(Hit Power|Blood|Caster|Safety) ", result)
            recipe = crafted[1] if crafted else None
            mods = self.g.lines(self.stats(
                (r[f"mod {i}"], r.get(f"mod {i} param"), r.get(f"mod {i} min"), r.get(f"mod {i} max")) for i in range(1, 6) if r.get(f"mod {i}")
            ))
            out.append({"in": parts, "out": result, "mods": mods, "group": self.recipe_group(text, recipe), "note": "Hell only" if r.get("min diff") == 2 else None})
        return out

    @staticmethod
    def recipe_group(text: str, crafted: str | None) -> str:
        if crafted:
            return "Crafting: " + crafted
        rules = [
            (r"Rune$", "Rune upgrades"), (r"Portal", "Portals"), (r"Uber Ancient", "Sunder charms"),
            (r"(Exceptional|Elite) (Unique|Set|Rare)", "Item upgrades"), (r"Repaired|Clear Sockets|Low Quality (Weapon|Armor)", "Repair and sockets"),
            (r"-> Socketed (Torso|Weapon|Helm|Shield)", "Repair and sockets"), (r"Re-rolled|Rare Item", "Rerolls and rare items"),
            (r"^3 \w+ \w+ -> (Flawed|Standard|Flawless|Perfect)", "Gem upgrades"), (r"Horadric Staff|Khalim|Token", "Quest items"),
        ]
        return next((name for pattern, name in rules if re.search(pattern, text)), "Other")

    # -- characters -------------------------------------------------------------------

    def classes(self) -> list[dict]:
        out = []
        for r in self.g.table("charstats"):
            code = next((c for c, n in CLASS_NAMES.items() if n == r["class"]), None)
            if not code:
                continue
            index = CLASS_CODES.index(code)
            out.append({
                "code": code, "name": r["class"], "str": r["str"], "dex": r["dex"], "vit": r["vit"], "int": r["int"],
                "life": r["vit"] + r["hpadd"], "mana": r["int"], "stamina": r["stamina"],
                "perLevel": [r["LifePerLevel"] / 4, r["ManaPerLevel"] / 4, r["StaminaPerLevel"] / 4],
                "perPoint": [r["LifePerVitality"] / 4, r["ManaPerMagic"] / 4, r["StaminaPerVitality"] / 4],
                "block": r["BlockFactor"], "tabs": self.g.tabs[index * 3 : index * 3 + 3],
            })
        return out

    def experience(self) -> list[list[int]]:
        rows = [r for r in self.g.table("experience") if isinstance(r["Level"], int) and 0 < r["Level"] < 99]
        return [[r["Level"], r["Amazon"], r["ExpRatio"]] for r in rows]

    def mercenaries(self) -> list[dict]:
        merged: dict[tuple, dict] = {}
        for r in self.g.table("hireling"):
            if r.get("Version") != 100:
                continue
            skills = [self.g.skill(r[f"Skill{i}"])["name"] for i in range(1, 7) if r.get(f"Skill{i}")]
            entry = merged.setdefault((r["Act"], tuple(skills)), {"act": r["Act"], "name": r["Hireling"].replace("Sorceror", "Sorcerer"), "skills": skills, "difficulties": {}})
            name = ["Normal", "Nightmare", "Hell"][r["Difficulty"] - 1]
            entry["difficulties"][name] = min(r["Level"], entry["difficulties"].get(name, 999))
        return list(merged.values())

    def skillers(self) -> list[dict]:
        out = []
        for r in self.g.table("magicprefix"):
            if r.get("mod1code") != "skilltab" or r.get("itype1") != "lcha" or not r.get("spawnable"):
                continue
            tab = int(r["mod1param"])
            cls = CLASS_CODES[tab // 3]
            out.append({"prefix": self.g.text(r["Name"], r["Name"]), "tab": self.g.tabs[tab], "cls": cls, "ilvl": r["level"],
                        "level": r["levelreq"], "tier": CURATED["skillerTiers"].get(f"{self.g.tabs[tab]}|{cls}"), "order": tab})
        return sorted(out, key=lambda s: s["order"])

    # -- world --------------------------------------------------------------------------

    def immunities(self, level: dict) -> list[str]:
        monsters = {r["Id"]: r for r in self.g.table("monstats")} if not hasattr(self, "_mon") else self._mon
        self._mon = monsters
        found = set()
        for i in range(1, 26):
            row = monsters.get(level.get(f"nmon{i}"))
            if row:
                found |= {name for key, name in IMMUNITIES if (row.get(f"{key}(H)") or 0) >= 100}
        return [name for _, name in IMMUNITIES if name in found]

    def zones(self) -> list[list[int]]:
        config = json.loads((GAME / "desecratedzones.json").read_text())["desecrated_zones"][0]
        return [[lv["level_id"] for lv in z["levels"] if lv["level_id"]] for z in config["zones"]]

    def areas(self) -> list[dict]:
        zone_of = {level: i for i, ids in enumerate(self.zones()) for level in ids}
        out = []
        for r in self.g.table("levels"):
            if not r.get("Id") or not r.get("LevelName"):
                continue
            town = not r.get("MonLvlEx")
            if 67 <= r["Id"] <= 72:  # the seven copies of Tal Rasha's Tomb share one row
                continue
            out.append({
                "id": r["Id"], "name": self.g.text(r["LevelName"], r["LevelName"]) + (" (Uber)" if r["Id"] == 136 else ""), "act": r["Act"] + 1,
                "levels": None if town else [r["MonLvlEx"], r["MonLvlEx(N)"], r["MonLvlEx(H)"]],
                "wp": r.get("Waypoint", 255) != 255, "zone": zone_of.get(r["Id"]), "dir": CURATED["directions"].get(str(r["Id"])),
                "immune": [] if town else self.immunities(r),
            })
        unknown = set(CURATED["directions"]) - {str(a["id"]) for a in out}
        if unknown:
            raise ValueError(f"directions for unknown level ids {unknown}")
        return out

    def heralds(self) -> dict:
        config = json.loads((GAME / "desecratedzones.json").read_text())["desecrated_zones"][0]
        hell = config["game_difficulties"]["rotw"]["hell"]["defaults"]
        return {
            "minutes": config["zone_duration_minutes"], "boost": hell["boost_level"], "xp": hell["boost_experience_percent"],
            "bounds": {d: [v["defaults"]["bound_incl_min"], v["defaults"]["bound_incl_max"]] for d, v in config["game_difficulties"]["rotw"].items() if isinstance(v, dict)},
            "tiers": [[t["herald_health_boost_percent"], t["herald_damage_boost_percent"], t["max_minions"], t["max_unique_mods"]] for t in hell["herald_tiers"]],
        }

    # -- everything ------------------------------------------------------------------------

    def data(self) -> dict:
        gamble = next(r for r in self.g.table("difficultylevels") if r["Name"] == "Hell")
        keep = {k: v for k, v in CURATED.items() if k not in ("directions", "runeChestAct", "topRunewords", "skillerTiers")}
        return {
            **keep, "classNames": CLASS_NAMES, "runes": self.runes(), "gems": self.gem_table(), "runewords": self.runewords(),
            "bases": self.bases(), "uniques": self.uniques(), "sets": self.sets(), "cube": self.cube(), "classes": self.classes(),
            "xp": self.experience(), "mercs": self.mercenaries(), "skillers": self.skillers(), "affixes": self.affixes(), "trinkets": self.trinkets(), "areas": self.areas(),
            "zones": self.zones(), "terror": self.heralds(), "breakpoints": breakpoints(),
            "gamble": {"rare": gamble["GambleRare"], "set": gamble["GambleSet"], "unique": gamble["GambleUnique"]},
            "belts": sorted({(self.g.item_name(r["code"]), self.belt_slots(r)) for r in self.g.table("armor") if r.get("type") == "belt" and r.get("spawnable")}, key=lambda b: (b[1], b[0])),
            "icons": icons(),
        }

    def belt_slots(self, row: dict) -> int:
        return self.g.table("belts")[row["belt"]]["numboxes"]


def defense_mods(stats: list[Stat]) -> dict:
    def total(name: str) -> list[float]:
        return [sum(s.lo for s in stats if s.name == name), sum(s.hi for s in stats if s.name == name)]

    names = {s.name for s in stats}
    ethereal = "always" if "#ethereal" in names else "never" if "#indestructible" in names else "can"
    return {"ed": total("item_armor_percent"), "flat": total("armorclass"), "perLevel": total("item_armor_perlevel"), "eth": ethereal}


def breakpoints() -> dict:
    config = json.loads((ROOT / "data" / "breakpoints.json").read_text(encoding="utf-8"))
    config.pop("_comment")
    for table in config.values():
        out = []
        for cls, label, *spec in table["rows"]:
            points = spec[0] if len(spec) == 1 else curve(*spec, table["base"], table["cap"], table["max"])
            out.append({"cls": cls, "label": label, "points": points})
        table["rows"] = out
    return config


def curve(length: int, speed: int, loop: int, base: int, cap: int | None, limit: int) -> list[list[int]]:
    points: list[list[int]] = []
    for stat in range(limit + 1):
        effective = 120 * stat // (120 + stat)
        if cap is not None:
            effective = min(effective, cap)
        frames = -(-256 * length // (speed * (base + effective) // 100)) - loop
        if not points or frames != points[-1][1]:
            points.append([stat, frames])
    return points


def icons() -> dict:
    def uri(path: Path) -> str:
        return "data:image/png;base64," + base64.b64encode(path.read_bytes()).decode()

    names = {f"rune-{p.stem}": p for p in (ICONS / "runes").glob("*.png")}
    names |= {f"gem-{p.stem}": p for p in (ICONS / "gems").glob("*.png")}
    names |= {"wp": ICONS / "pics" / "wp.png", "terror": ICONS / "pics" / "terror_mob.png"}
    return {k: uri(v) for k, v in sorted(names.items())}


def inline_assets(css: str) -> str:
    """Replace url(asset:name) with the file from web/assets, so the page stays one file."""
    kinds = {".woff2": "font/woff2", ".png": "image/png"}

    def one(match: re.Match) -> str:
        path = ROOT / "web" / "assets" / match[1]
        return f"url(data:{kinds[path.suffix]};base64,{base64.b64encode(path.read_bytes()).decode()})"

    return re.sub(r"url\(asset:([\w.-]+)\)", one, css)


def page(data: dict) -> str:
    web = ROOT / "web"
    # "</" must not appear inside an inline script.
    payload = json.dumps(data, ensure_ascii=True, separators=(",", ":")).replace("</", "<\\/")
    html = (web / "index.html").read_text(encoding="utf-8")
    parts = {
        "/*STYLE*/": inline_assets((web / "style.css").read_text(encoding="utf-8")),
        "/*DATA*/": f"const D2={payload};",
        "/*IAS*/": (web / "ias.js").read_text(encoding="utf-8"),
        "/*ITEMS*/": (web / "items.js").read_text(encoding="utf-8"),
        "/*APP*/": (web / "app.js").read_text(encoding="utf-8"),
    }
    for marker, content in parts.items():
        if html.count(marker) != 1:
            raise ValueError(f"index.html must contain {marker} once")
        html = html.replace(marker, content)
    return html


def main() -> None:
    if not GAME.is_dir():
        sys.exit("sources/ is missing. Run scripts/fetch-sources.sh first.")
    data = Builder().data()
    if "--data" in sys.argv:
        print(json.dumps(data, indent=1))
        return
    out = ROOT / "dist" / "index.html"
    out.parent.mkdir(exist_ok=True)
    out.write_text(page(data), encoding="utf-8")
    counts = {k: len(data[k]) for k in ("runewords", "uniques", "sets", "bases", "cube", "areas", "zones")}
    print(f"{out.relative_to(ROOT)}: {out.stat().st_size // 1024} KiB", counts)


if __name__ == "__main__":
    main()
