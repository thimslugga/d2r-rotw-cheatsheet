"""Load the extracted game tables (blizzhackers/d2data) and turn item properties into in-game text."""

from __future__ import annotations

import json
import re
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any

CLASS_CODES = ["ama", "sor", "nec", "pal", "bar", "dru", "ass", "war"]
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
ELEMENT_LENGTH = {"cold": "coldlength", "poison": "poisonlength"}
RESISTS = ["fireresist", "lightresist", "coldresist", "poisonresist"]
MAX_RESISTS = ["maxfireresist", "maxlightresist", "maxcoldresist", "maxpoisonresist"]
ATTRIBUTES = ["strength", "dexterity", "vitality", "energy"]

# Stats the game keeps internal or that repeat what other columns already show.
HIDDEN_STATS = {"state", "fade", "item_extrablood", "maxdurability", "item_extra_stack"}

# Crafted sunder charms name a fifth affix group that the shipped tables do not define.
RESERVED_GROUP = re.compile(r"(gelid|incendiary|magnetic|virulent|breaching|mystical)-affix5")


def rows(path: Path) -> list[dict]:
    data = json.loads(path.read_text(encoding="utf-8"))
    return list(data.values()) if isinstance(data, dict) else data


@dataclass
class Stat:
    """One rolled stat. lo/hi are the two ends of the roll."""

    name: str
    lo: float = 0
    hi: float = 0
    param: Any = None
    extra: dict = field(default_factory=dict)


class GameData:
    def __init__(self, root: Path):
        self.root = root
        self.strings: dict[str, str] = json.loads((root / "allstrings-eng.json").read_text(encoding="utf-8"))
        self.props = {r["code"].lower(): r for r in self.table("properties") if r.get("code")}
        self.groups = {r["code"].lower(): r for r in self.table("propertygroups") if r.get("code")}
        self.stats = {r["Stat"]: r for r in self.table("itemstatcost") if r.get("Stat")}
        self.monsters = {r["*hcIdx"]: r for r in self.table("monstats") if "*hcIdx" in r}
        self._index_skills()
        self.tabs = self._tab_names()
        self.items = {r["code"]: r for t in ("weapons", "armor", "misc") for r in self.table(t) if r.get("code")}
        self.types = {r["Code"]: r for r in self.table("itemtypes") if r.get("Code")}

    def table(self, name: str) -> list[dict]:
        return rows(self.root / f"{name}.json")

    def text(self, key: object, default: str | None = None) -> str:
        value = self.strings.get(str(key))
        if value:
            return clean(value)
        if default is None:
            raise KeyError(f"no display string for {key!r}")
        return default

    # -- skills -----------------------------------------------------------

    def _index_skills(self) -> None:
        desc = {r["skilldesc"]: r for r in self.table("skilldesc") if r.get("skilldesc")}
        self.skills: dict[str, dict] = {}
        for row in self.table("skills"):
            if not row.get("skill"):
                continue
            label = self.text(desc.get(row.get("skilldesc"), {}).get("str name"), row["skill"])
            entry = {"name": label, "cls": row.get("charclass"), "row": row}
            self.skills[str(row["*Id"])] = entry
            self.skills[row["skill"].lower()] = entry

    def skill(self, ref: object) -> dict:
        found = self.skills.get(str(ref).lower())
        if not found:
            raise KeyError(f"unknown skill {ref!r}")
        return found

    def _tab_names(self) -> list[str]:
        by_class = {r["class"]: r for r in self.table("charstats") if r.get("StrSkillTab1")}
        names = []
        for code in CLASS_CODES:
            row = by_class[CLASS_NAMES[code]]
            for i in (1, 2, 3):
                raw = self.text(row[f"StrSkillTab{i}"])
                names.append(re.sub(r"^\+?%\+?d to ", "", raw))
        return names

    # -- item types --------------------------------------------------------

    def is_type(self, code: str, wanted: str) -> bool:
        if code == wanted:
            return True
        row = self.types.get(code)
        if not row:
            return False
        return any(self.is_type(row[k], wanted) for k in ("Equiv1", "Equiv2") if row.get(k))

    def item_name(self, code: str) -> str:
        row = self.items[code]
        return self.text(row.get("namestr"), row["name"])

    # -- properties -> stats -----------------------------------------------

    def expand(self, code: str, param: Any, lo: Any, hi: Any) -> list[Stat]:
        """Resolve one property into stats. Unknown codes raise, so a new patch cannot be dropped silently."""
        if code.startswith("*"):
            return []
        key = code.lower()
        if key in self.groups:
            return self._expand_group(self.groups[key])
        if RESERVED_GROUP.fullmatch(key):
            return []
        prop = self.props[key]
        lo = 0 if lo is None else lo
        hi = lo if hi is None else hi
        out: list[Stat] = []
        for i in range(1, 8):
            func = prop.get(f"func{i}")
            if not func:
                continue
            stat = prop.get(f"stat{i}")
            val = prop.get(f"val{i}")
            out += self._apply(func, stat, val, param, lo, hi)
        return out

    def _apply(self, func: int, stat: Any, val: Any, param: Any, lo: Any, hi: Any) -> list[Stat]:
        if func in (1, 2, 3, 8):
            return [Stat(stat, lo, hi)]
        if func == 5:
            return [Stat("mindamage", lo, hi)]
        if func == 6:
            return [Stat("maxdamage", lo, hi)]
        if func == 7:
            return [Stat("#ed", lo, hi)]
        if func == 10:
            return [Stat(stat, lo, hi, param=int(param))]
        if func == 11:
            return [Stat(stat, lo or 5, lo or 5, param=(str(param), hi))]
        if func == 12:
            return [Stat("#randskill", param, param, param=(lo, hi))]
        if func == 14:
            return [Stat("#sockets", lo or param or 0, hi or param or 0)]
        if func == 15:
            return [Stat(stat, lo, lo)]
        if func == 16:
            return [Stat(stat, hi, hi)]
        if func == 17:
            value = param if param not in (None, "") else lo
            return [Stat(stat, value, value if param not in (None, "") else hi)]
        if func == 19:
            return [Stat(stat, 1, 1, param=(str(param), hi, lo))]
        if func == 20:
            return [Stat("#indestructible", 1, 1)]
        if func == 21:
            return [Stat(stat, lo, hi, param=val)]
        if func == 22:
            return [Stat(stat, lo, hi, param=str(param))]
        if func == 23:
            return [Stat("#ethereal", 1, 1)]
        if func == 24:
            return [Stat(stat, lo, hi, param=param)]
        if func == 36:
            return [Stat("#randclass", val, val)]
        raise ValueError(f"property function {func} ({stat}) is not handled")

    def _expand_group(self, group: dict) -> list[Stat]:
        picks = []
        for i in range(1, 9):
            code = group.get(f"Prop{i}")
            if not code:
                continue
            param = group.get(f"ParMin{i}")
            param_hi = group.get(f"ParMax{i}")
            lo, hi = group.get(f"ModMin{i}"), group.get(f"ModMax{i}")
            if code == "skilltab" and param != param_hi:
                picks.append([Stat("#randtab", lo or 0, hi or 0, param=(param, param_hi))])
            else:
                picks.append(self.expand(code, param, lo, hi))
        if group.get("PickMode") == 0 or len(picks) == 1:
            return [s for p in picks for s in p]
        lines = [" and ".join(self.lines(p)) for p in picks]
        return [Stat("#oneof", param=tuple(lines))]

    # -- stats -> text -------------------------------------------------------

    def lines(self, stats: list[Stat]) -> list[str]:
        """Sum equal stats and render them in the order the game uses."""
        merged = self._merge(stats)
        out: list[tuple[float, int, str]] = []
        self._pop_damage(merged, out)
        self._pop_same(merged, out, RESISTS, "All Resistances +{}", 36)
        self._pop_same(merged, out, MAX_RESISTS, "+{}% to All Maximum Resistances", 45)
        self._pop_same(merged, out, ATTRIBUTES, "+{} to all Attributes", 67)
        for stat in merged.values():
            text = self._render(stat)
            if text:
                out.append((self._priority(stat.name), len(out), text))
        out.sort(key=lambda t: (-t[0], t[1]))
        return [t[2] for t in out]

    def _merge(self, stats: list[Stat]) -> dict[tuple, Stat]:
        merged: dict[tuple, Stat] = {}
        for s in stats:
            key = (s.name, s.param)
            if key in merged:
                merged[key].lo += s.lo
                merged[key].hi += s.hi
                merged[key].extra["count"] += 1
            else:
                merged[key] = Stat(s.name, s.lo, s.hi, s.param, {"count": 1})
        return merged

    def _pop_same(self, merged, out, names, template, priority) -> None:
        found = [merged.get((n, None)) for n in names]
        if all(found) and len({(s.lo, s.hi) for s in found}) == 1:
            for n in names:
                del merged[(n, None)]
            out.append((priority, len(out), template.format(span(found[0].lo, found[0].hi))))

    def _pop_damage(self, merged, out) -> None:
        low, high = merged.get(("mindamage", None)), merged.get(("maxdamage", None))
        if low and high and low.hi < high.lo:
            del merged[("mindamage", None)], merged[("maxdamage", None)]
            out.append((127, len(out), f"Adds {span(low.lo, low.hi)}-{span(high.lo, high.hi)} Damage"))
        for prefix, word in (
            ("fire", "Fire"),
            ("light", "Lightning"),
            ("magic", "Magic"),
            ("cold", "Cold"),
            ("poison", "Poison"),
        ):
            low, high = merged.get((f"{prefix}mindam", None)), merged.get((f"{prefix}maxdam", None))
            length = merged.pop((ELEMENT_LENGTH.get(prefix), None), None)
            if not (low and high):
                continue
            del merged[(f"{prefix}mindam", None)], merged[(f"{prefix}maxdam", None)]
            priority = self._priority(f"{prefix}maxdam")
            if prefix == "poison":
                frames = length.lo / length.extra["count"]
                a, b = round(low.lo * frames / 256), round(high.hi * frames / 256)
                amount = f"+{a}" if a == b else f"Adds {a}-{b}"
                text = f"{amount} Poison Damage over {seconds(frames)}"
            else:
                a, b = span(low.lo, low.hi), span(high.lo, high.hi)
                text = f"+{a} {word} Damage" if a == b else f"Adds {a}-{b} {word} Damage"
                if length:
                    text += f" ({seconds(length.lo)})"
            out.append((priority, len(out), text))

    def _priority(self, name: str) -> float:
        fixed = {
            "#ed": 129,
            "#randskill": 151,
            "#randclass": 150,
            "#randtab": 151,
            "#oneof": 0.5,
            "#sockets": -1,
            "#ethereal": -2,
            "#indestructible": 5,
        }
        if name in fixed:
            return fixed[name]
        return self.stats[name].get("descpriority") or 0

    def _render(self, s: Stat) -> str | None:
        value = span(s.lo, s.hi)
        special = {
            "#ed": lambda: f"+{value}% Enhanced Damage",
            "#sockets": lambda: f"Socketed ({value})",
            "#indestructible": lambda: "Indestructible",
            "item_levelreq": lambda: f"Required level +{value}",
            "#ethereal": lambda: "Ethereal (Cannot be Repaired)",
            "#randclass": lambda: f"+{value} to Random Class Skill Levels",
            "#oneof": lambda: "One of: " + " / ".join(s.param),
        }
        if s.name in special:
            return special[s.name]()
        if s.name == "#randskill":
            cls = self.skill(s.param[0])["cls"]
            return f"+{value} to a Random {CLASS_NAMES[cls]} Skill"
        if s.name == "#randtab":
            return f"+{value} to a Random {CLASS_NAMES[CLASS_CODES[int(s.param[0]) // 3]]} Skill Tree"
        if s.name in HIDDEN_STATS:
            return None
        return self._render_table_stat(s, value)

    def _render_table_stat(self, s: Stat, value: str) -> str:
        row = self.stats[s.name]
        func = row.get("descfunc")
        text = self.text(row.get("descstrpos"))
        if s.hi < 0 and row.get("descstrneg") and row["descstrneg"] != row["descstrpos"]:
            text, value = self.text(row["descstrneg"]), span(-s.hi, -s.lo)
        if s.name == "item_addclassskills":
            return f"+{value} to {CLASS_NAMES[CLASS_CODES[s.param]]} Skill Levels"
        if s.name == "item_addskill_tab":
            return f"+{value} to {self.tabs[s.param]} ({CLASS_NAMES[CLASS_CODES[s.param // 3]]} Only)".replace(
                " Skills (", " Skills ("
            )
        if func == 5:  # stored in 128ths
            return fill(text, span(s.lo * 100 // 128, s.hi * 100 // 128))
        if func == 12:
            return text if s.hi <= 1 else f"{text} +{value}"
        if func == 15:
            skill, level = s.param
            if level:
                shown = str(level)
            else:
                shown = "(scales with item level)"
            return fill(text, value, shown, self.skill(skill)["name"])
        if func == 16:
            return fill(text, value, self.skill(s.param)["name"])
        if func == 24:
            skill, level, charges = s.param
            if level < 0 or charges < 0:
                return f"{self.skill(skill)['name']} (Charges; level and count scale with item level)"
            return f"Level {level} {self.skill(skill)['name']} ({charges} Charges)"
        if func == 27:
            info = self.skill(s.param)
            suffix = f" ({CLASS_NAMES[info['cls']]} Only)" if info["cls"] else ""
            return f"+{value} to {info['name']}{suffix}"
        if func == 28:
            return f"+{value} to {self.skill(s.param)['name']}"
        if func == 23:
            monster = self.monsters[s.param]
            return f"{value}% Reanimate as: {self.text(monster['NameStr'], monster['Id'])}"
        if func == 11:
            return f"Repairs 1 Durability in {round(100 / s.lo)} Seconds"
        if row.get("op") in (2, 4, 5):
            return self._per_level(s, row, text)
        return fill(text, value)

    def _per_level(self, s: Stat, row: dict, text: str) -> str:
        scale = 2 ** (row.get("op param") or 0)
        at_99 = span(int(s.lo * 99 / scale), int(s.hi * 99 / scale))
        return f"{fill(text, f'{int(s.lo / scale)}-{at_99}')} (Based on Character Level)"


def clean(text: str) -> str:
    """Remove color codes and grammar markers from a localized string."""
    text = re.sub(r"\u00ffc.", "", text)
    text = re.sub(r"\[(ms|fs|ns|pl|mp|fp|np)\]", "", text)
    return text.replace("\u2019", "'").replace("\r", "").strip()


def number(value: float) -> str:
    return str(int(value)) if float(value).is_integer() else f"{value:g}"


def span(lo: float, hi: float) -> str:
    return number(lo) if lo == hi else f"[{number(min(lo, hi))} to {number(max(lo, hi))}]" if lo < 0 or hi < 0 else f"[{number(lo)}-{number(hi)}]"


def seconds(frames: float) -> str:
    value = round(frames / 25, 1)
    return f"{number(value)} Second" + ("" if value == 1 else "s")


def fill(template: str, *values: str) -> str:
    """Substitute printf-style placeholders in order."""
    parts = iter(values)

    def one(match: re.Match) -> str:
        value = next(parts)
        return f"+{value}" if "+" in match.group(0) and not value.startswith("-") else value

    text = re.sub(r"%\+?[dis]", one, template).replace("%%", "%")
    return text.replace("+[-", "[-")
