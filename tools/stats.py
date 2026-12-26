"""Turn item properties from the game tables into the text the game shows."""

from __future__ import annotations

from dataclasses import dataclass, replace
import re
from typing import Any, TYPE_CHECKING

from gamedata import (
    CLASS_CODES,
    CLASS_NAMES,
    GameDataError,
    TREES_PER_CLASS,
)

if TYPE_CHECKING:
    from collections.abc import Callable, Iterable, Iterator

    from gamedata import (
        GameData,
        Row,
    )

type Property = tuple[str, Any, Any, Any]
type Merged = dict[tuple[str, Any], Stat]
type Line = tuple[float, str]

FRAMES_PER_SECOND = 25
MAX_LEVEL = 99

RESISTS = ("fireresist", "lightresist", "coldresist", "poisonresist")
MAX_RESISTS = ("maxfireresist", "maxlightresist", "maxcoldresist", "maxpoisonresist")
ATTRIBUTES = ("strength", "dexterity", "vitality", "energy")
# Stats that show as one line when they are equal, with the position of that line.
COMBINED = (
    (RESISTS, "All Resistances +{}", 36),
    (MAX_RESISTS, "+{}% to All Maximum Resistances", 45),
    (ATTRIBUTES, "+{} to all Attributes", 67),
)
ELEMENTS = {"fire": "Fire", "light": "Lightning", "magic": "Magic", "cold": "Cold"}
DAMAGE_PRIORITY = 127

# Stats the game keeps internal, or that repeat what other columns already show.
HIDDEN_STATS = {"state", "fade", "item_extrablood", "maxdurability", "item_extra_stack"}
# Stat operations that scale with character level.
PER_LEVEL_OPS = {2, 4, 5}
# Crafted sunder charms name a fifth affix group that the shipped tables do not define.
RESERVED_GROUP = re.compile(r"(gelid|incendiary|magnetic|virulent|breaching|mystical)-affix5")

# Names that start with "#" do not exist in the game: they stand for properties without a stat.
OWN_PRIORITY: dict[str, float] = {
    "#ed": 129,
    "#randskill": 151,
    "#randclass": 150,
    "#randtree": 151,
    "#oneof": 0.5,
    "#sockets": -1,
    "#ethereal": -2,
    "#indestructible": 5,
}


@dataclass
class Stat:
    """One rolled stat; lo and hi are the two ends of the roll."""

    name: str
    lo: float = 0
    hi: float = 0
    param: Any = None
    count: int = 1


@dataclass(frozen=True)
class Roll:
    """One function of a property, with the values the item gives it."""

    stat: str
    val: Any
    param: Any
    lo: Any
    hi: Any


def number(value: float) -> str:
    """Format a number without a needless ".0"."""
    return str(int(value)) if float(value).is_integer() else f"{value:g}"


def span(lo: float, hi: float) -> str:
    """Format a roll: "5", "[5-10]" or "[-90 to -70]"."""
    if lo == hi:
        return number(lo)
    joiner = " to " if min(lo, hi) < 0 else "-"
    return f"[{number(min(lo, hi))}{joiner}{number(max(lo, hi))}]"


def seconds(frames: float) -> str:
    """Format a duration given in game frames."""
    value = round(frames / FRAMES_PER_SECOND, 1)
    return f"{number(value)} Second" + ("" if value == 1 else "s")


def fill(template: str, *values: str) -> str:
    """Substitute printf-style placeholders in order."""
    parts = iter(values)

    def one(match: re.Match[str]) -> str:
        value = next(parts)
        return f"+{value}" if "+" in match.group(0) and not value.startswith("-") else value

    text = re.sub(r"%\+?[dis]", one, template).replace("%%", "%")
    return text.replace("+[-", "[-")


def damage(low: str, high: str, word: str) -> str:
    """Format a damage range; the word carries its trailing space."""
    return f"+{low} {word}Damage" if low == high else f"Adds {low}-{high} {word}Damage"


def numbered(row: Row, columns: str, last: int) -> Iterator[Property]:
    """Yield the (code, param, min, max) groups of a row.

    Args:
        row: A table row.
        columns: The four column names, separated by "|", with "{}" for the number.
        last: The highest number.
    """
    code, param, low, high = columns.split("|")
    for i in range(1, last + 1):
        if row.get(code.format(i)):
            values = [row.get(name.format(i)) for name in (param, low, high)]
            yield row[code.format(i)], values[0], values[1], values[2]


def _plain(r: Roll) -> Stat:
    return Stat(r.stat, r.lo, r.hi)


def _named(name: str) -> Callable[[Roll], Stat]:
    return lambda r: Stat(name, r.lo, r.hi)


def _flag(name: str) -> Callable[[Roll], Stat]:
    return lambda _: Stat(name, 1, 1)


def _from_param(r: Roll) -> Stat:
    """Use the parameter as the value; some rows leave it empty and use min and max."""
    return _plain(r) if r.param in {None, ""} else Stat(r.stat, r.param, r.param)


# What each property function (func1 to func7 in properties.txt) does with its values.
FUNCTIONS: dict[int, Callable[[Roll], Stat]] = {
    1: _plain,
    2: _plain,
    3: _plain,
    5: _named("mindamage"),
    6: _named("maxdamage"),
    7: _named("#ed"),
    8: _plain,
    10: lambda r: Stat(r.stat, r.lo, r.hi, int(r.param)),
    11: lambda r: Stat(r.stat, r.lo or 5, r.lo or 5, (str(r.param), r.hi)),
    12: lambda r: Stat("#randskill", r.param, r.param, (r.lo, r.hi)),
    14: lambda r: Stat("#sockets", r.lo or r.param or 0, r.hi or r.param or 0),
    15: lambda r: Stat(r.stat, r.lo, r.lo),
    16: lambda r: Stat(r.stat, r.hi, r.hi),
    17: _from_param,
    19: lambda r: Stat(r.stat, 1, 1, (str(r.param), r.hi, r.lo)),
    20: _flag("#indestructible"),
    21: lambda r: Stat(r.stat, r.lo, r.hi, r.val),
    22: lambda r: Stat(r.stat, r.lo, r.hi, str(r.param)),
    23: _flag("#ethereal"),
    24: lambda r: Stat(r.stat, r.lo, r.hi, r.param),
    36: lambda r: Stat("#randclass", r.val, r.val),
}


class StatText:
    """Expands properties into stats and renders stats as in-game text."""

    def __init__(self, game: GameData) -> None:
        """Use the names and stat descriptions of the given tables."""
        self.game = game
        self._own: dict[str, Callable[[Stat, str], str]] = {
            "#ed": lambda _, v: f"+{v}% Enhanced Damage",
            "#sockets": lambda _, v: f"Socketed ({v})",
            "#indestructible": lambda _, __: "Indestructible",
            "#ethereal": lambda _, __: "Ethereal (Cannot be Repaired)",
            "#randclass": lambda _, v: f"+{v} to Random Class Skill Levels",
            "#oneof": lambda s, _: "One of: " + " / ".join(s.param),
            "#randskill": self._random_skill,
            "#randtree": self._random_tree,
            "item_levelreq": lambda _, v: f"Required level +{v}",
            "item_addclassskills": self._class_skills,
            "item_addskill_tab": self._skill_tree,
        }
        # By descfunc in itemstatcost.txt.
        self._described: dict[int, Callable[[Stat, str, str], str]] = {
            # Stored in 128ths.
            5: lambda s, _, text: fill(text, span(s.lo * 100 // 128, s.hi * 100 // 128)),
            11: lambda s, _, __: f"Repairs 1 Durability in {round(100 / s.lo)} Seconds",
            12: lambda s, v, text: text if s.hi <= 1 else f"{text} +{v}",
            15: self._chance_to_cast,
            16: lambda s, v, text: fill(text, v, self._skill_name(s.param)),
            23: self._reanimate,
            24: self._charges,
            27: self._class_skill,
            28: lambda s, v, _: f"+{v} to {self._skill_name(s.param)}",
        }

    # Properties to stats

    def expand(self, prop: Property) -> list[Stat]:
        """Resolve one property into stats.

        Unknown codes raise KeyError, so a new patch cannot be dropped silently.
        """
        code, param, lo, hi = prop
        key = code.lower()
        if code.startswith("*") or RESERVED_GROUP.fullmatch(key):
            return []
        if key in self.game.groups:
            return self._expand_group(self.game.groups[key])
        lo = 0 if lo is None else lo
        hi = lo if hi is None else hi
        row = self.game.props[key]
        return [
            self._apply(
                row[f"func{i}"], Roll(row.get(f"stat{i}", ""), row.get(f"val{i}"), param, lo, hi)
            )
            for i in range(1, 8)
            if row.get(f"func{i}")
        ]

    @staticmethod
    def _apply(func: int, roll: Roll) -> Stat:
        if func not in FUNCTIONS:
            msg = f"property function {func} ({roll.stat}) is not handled"
            raise GameDataError(msg)
        return FUNCTIONS[func](roll)

    def expand_all(self, props: Iterable[Property]) -> list[Stat]:
        """Resolve several properties."""
        return [stat for prop in props for stat in self.expand(prop)]

    def _expand_group(self, group: Row) -> list[Stat]:
        """Resolve a property group: all of its properties, or one picked at random."""
        picks = []
        for code, param, lo, hi in numbered(group, "Prop{}|ParMin{}|ModMin{}|ModMax{}", 8):
            i = len(picks) + 1
            param_hi = group.get(f"ParMax{i}")
            if code == "skilltab" and param != param_hi:
                picks.append([Stat("#randtree", lo or 0, hi or 0, param)])
            else:
                picks.append(self.expand((code, param, lo, hi)))
        if group.get("PickMode") == 0 or len(picks) == 1:
            return [stat for pick in picks for stat in pick]
        return [Stat("#oneof", param=tuple(" and ".join(self.lines(pick)) for pick in picks))]

    # Stats to text

    def lines(self, stats: Iterable[Stat]) -> list[str]:
        """Add up equal stats and render them in the order the game uses."""
        merged = self._merge(stats)
        out = [*self._pop_damage(merged), *self._pop_combined(merged)]
        shown = (stat for stat in merged.values() if stat.name not in HIDDEN_STATS)
        out.extend((self._priority(stat.name), self._render(stat)) for stat in shown)
        # The sort is stable, so equal priorities keep the order above.
        return [text for _, text in sorted(out, key=lambda line: -line[0])]

    @staticmethod
    def _merge(stats: Iterable[Stat]) -> Merged:
        merged: Merged = {}
        for stat in stats:
            key = (stat.name, stat.param)
            old = merged.get(key)
            merged[key] = replace(
                stat,
                lo=stat.lo + (old.lo if old else 0),
                hi=stat.hi + (old.hi if old else 0),
                count=old.count + 1 if old else 1,
            )
        return merged

    @staticmethod
    def _pop_combined(merged: Merged) -> Iterator[Line]:
        """Take out resistances and attributes that are all equal."""
        for names, template, priority in COMBINED:
            found = [merged[n, None] for n in names if (n, None) in merged]
            if len(found) == len(names) and len({(s.lo, s.hi) for s in found}) == 1:
                for name in names:
                    del merged[name, None]
                yield priority, template.format(span(found[0].lo, found[0].hi))

    def _pop_damage(self, merged: Merged) -> Iterator[Line]:
        """Take out minimum and maximum damage pairs, plain first, then by element."""
        low, high = merged.get(("mindamage", None)), merged.get(("maxdamage", None))
        if low and high and low.hi < high.lo:
            del merged["mindamage", None], merged["maxdamage", None]
            yield DAMAGE_PRIORITY, damage(span(low.lo, low.hi), span(high.lo, high.hi), "")
        for prefix, word in ELEMENTS.items():
            length = merged.pop((f"{prefix}length", None), None)
            pair = self._pop_pair(merged, prefix)
            if pair:
                low, high = pair
                text = damage(span(low.lo, low.hi), span(high.lo, high.hi), f"{word} ")
                duration = f" ({seconds(length.lo)})" if length else ""
                yield self._priority(high.name), text + duration
        yield from self._pop_poison(merged)

    def _pop_poison(self, merged: Merged) -> Iterator[Line]:
        """Poison is stored per frame in 256ths; several sources average their durations."""
        length = merged.pop(("poisonlength", None), None)
        pair = self._pop_pair(merged, "poison")
        if pair and length:
            frames = length.lo / length.count
            low, high = (str(round(v * frames / 256)) for v in (pair[0].lo, pair[1].hi))
            text = f"{damage(low, high, 'Poison ')} over {seconds(frames)}"
            yield self._priority(pair[1].name), text

    @staticmethod
    def _pop_pair(merged: Merged, prefix: str) -> tuple[Stat, Stat] | None:
        low, high = (f"{prefix}mindam", None), (f"{prefix}maxdam", None)
        if low not in merged or high not in merged:
            return None
        return merged.pop(low), merged.pop(high)

    def _priority(self, name: str) -> float:
        if name in OWN_PRIORITY:
            return OWN_PRIORITY[name]
        return self.game.stats[name].get("descpriority") or 0

    def _render(self, stat: Stat) -> str:
        value = span(stat.lo, stat.hi)
        if stat.name in self._own:
            return self._own[stat.name](stat, value)
        row = self.game.stats[stat.name]
        text = self.game.text(row.get("descstrpos"))
        negative = row.get("descstrneg")
        if stat.hi < 0 and negative and negative != row["descstrpos"]:
            text, value = self.game.text(negative), span(-stat.hi, -stat.lo)
        describe = self._described.get(row.get("descfunc") or 0)
        if describe:
            return describe(stat, value, text)
        if row.get("op") in PER_LEVEL_OPS:
            return self._per_level(stat, row, text)
        return fill(text, value)

    @staticmethod
    def _per_level(stat: Stat, row: Row, text: str) -> str:
        scale = 2 ** (row.get("op param") or 0)
        first = int(stat.lo / scale)
        last = span(int(stat.lo * MAX_LEVEL / scale), int(stat.hi * MAX_LEVEL / scale))
        return f"{fill(text, f'{first}-{last}')} (Based on Character Level)"

    def _skill_name(self, ref: object) -> str:
        return self.game.skill(ref)["name"]

    def _random_skill(self, stat: Stat, value: str) -> str:
        cls = self.game.skill(stat.param[0])["cls"]
        return f"+{value} to a Random {CLASS_NAMES[cls]} Skill"

    @staticmethod
    def _tree_class(tree: int) -> str:
        return CLASS_NAMES[CLASS_CODES[tree // TREES_PER_CLASS]]

    def _random_tree(self, stat: Stat, value: str) -> str:
        return f"+{value} to a Random {self._tree_class(int(stat.param))} Skill Tree"

    @staticmethod
    def _class_skills(stat: Stat, value: str) -> str:
        return f"+{value} to {CLASS_NAMES[CLASS_CODES[stat.param]]} Skill Levels"

    def _skill_tree(self, stat: Stat, value: str) -> str:
        return f"+{value} to {self.game.trees[stat.param]} ({self._tree_class(stat.param)} Only)"

    def _chance_to_cast(self, stat: Stat, value: str, text: str) -> str:
        skill, level = stat.param
        shown = str(level) if level else "(scales with item level)"
        return fill(text, value, shown, self._skill_name(skill))

    def _reanimate(self, stat: Stat, value: str, _: str) -> str:
        monster = self.game.monsters[stat.param]
        return f"{value}% Reanimate as: {self.game.text(monster['NameStr'], monster['Id'])}"

    def _charges(self, stat: Stat, _: str, __: str) -> str:
        skill, level, charges = stat.param
        name = self._skill_name(skill)
        if level < 0 or charges < 0:
            return f"{name} (Charges; level and count scale with item level)"
        return f"Level {level} {name} ({charges} Charges)"

    def _class_skill(self, stat: Stat, value: str, _: str) -> str:
        skill = self.game.skill(stat.param)
        suffix = f" ({CLASS_NAMES[skill['cls']]} Only)" if skill["cls"] else ""
        return f"+{value} to {skill['name']}{suffix}"
