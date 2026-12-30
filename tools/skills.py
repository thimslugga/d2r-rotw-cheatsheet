"""Every class skill with its texts, synergies and values per level, from the tooltip formulas.

skilldesc.txt names the lines of a skill's tooltip and the formula behind each number;
skillcalc.txt explains the codes in the formulas. All values are read with points in this one
skill only, so without synergies and masteries.
"""

from __future__ import annotations

from dataclasses import dataclass
from functools import cache
import re
from typing import TYPE_CHECKING

from calc import divide, evaluate
from gamedata import CLASS_CODES, clean, TREES_PER_CLASS

if TYPE_CHECKING:
    from collections.abc import Callable, Iterator

    from gamedata import GameData, Row

LAST_LEVEL = 40
LEVELS = range(1, LAST_LEVEL + 1)
PARTS = 256
FRAMES = 25
MIDDLE = 100
# Damage grows by another amount from each of these levels on, and lengths by three.
DAMAGE_STEPS = (1, 8, 16, 22, 28)
LENGTH_STEPS = (1, 8, 16)
# The formats of the lines, by their number in the table.
LIFE, HEADING, NAMED, PET_DAMAGE = 13, 40, 78, 34
DECIMAL = (31, 36)
SYNERGY_DIVIDED = 79
PLACEHOLDER = re.compile(r"%(\+?)d")
VALUE = re.compile(r"[+-]?%\+?d(?:\.%d)?(?:-%\+?d)?(?:%%)?")
# A line that starts like this is a sentence of its own. Every other line continues the one before.
NEW_SENTENCE = re.compile(
    r"\n(?=consecutive|must|can only|adds |each |requires|this curse|lowers|cold arrows|"
    r"freezes and|Reduces|attacks two)"
)
# Labels for lines whose text makes a poor one without its number.
LABELS = {
    "over %d second": "Length of the poison in seconds",
    "%d skeleton total": "Skeletons",
    "%d skeleton mage": "Skeleton mages",
    "Hex Removed after %d Explosion": "Explosions before the hex ends",
    "Life: %d": "Life in Hell",
    "Freezes for %d second": "Freeze length in seconds",
    "Charge 3 - Freezes for %d seconds": "Charge 3 - Freeze length in seconds",
    "Monster runs up to %d yards": "Monsters run up to this many yards",
    "Attacks up to %d targets": "Targets",
    "Attacker Takes Damage of %d": "Attacker takes damage",
    "+%d Seconds to Miasma Duration": "Seconds added to Miasma",
    "%d Kick": "Kicks",
    "%d Echo": "Echoes",
}
# Fixed lines that say nothing.
NOTHING = re.compile(r": \+?0%?$|^%s: \+0 ")
# Texts that the string table lacks or marks as unfinished.
TEXTS = {"StrSkillChainMaxCount": "Chains: %d"}
UNFINISHED = re.compile(r"^\[PH\] ?")
MASTERIES = {
    "macr": r"passive_mastery_\w+_crit",
    "madm": r"passive_mastery_\w+_dmg",
    "math": r"passive_mastery_\w+_th",
    "mair": r"passive_mastery_item_req_percent",
    "manc": r"passive_mastery_noconsume",
    "mapi": r"skill_pierce",
}
# Skill columns behind the formula codes, by the start of the code and its number.
COLUMNS = {"clc": "calc{}", "pst": "passivecalc{}", "ps": "passivecalc{}", "ast": "aurastatcalc{}"}


def growth(first: int, gains: list[int], steps: tuple[int, ...], *, level: int) -> int:
    """Return a value that starts at level 1 and gains another amount per level after each step."""
    ends = (*steps[1:], max(level, steps[-1]))
    levels = (max(0, min(level, end) - start) for start, end in zip(steps, ends, strict=True))
    return first + sum(gain * count for gain, count in zip(gains, levels, strict=True))


def spread(low: int, high: int, level: int) -> int:
    """Return a value that nears a limit, as the "dm" codes do. The game rounds twice."""
    return divide(divide(110 * level, level + 6) * (high - low), 100) + low


def decimal(value: int, divisor: int) -> str:
    """Return a quotient with at most one decimal, cut off as in the game."""
    tenths = abs(value) * 10 // divisor
    sign = "-" if value < 0 and tenths else ""
    return f"{sign}{tenths // 10}" + (f".{tenths % 10}" if tenths % 10 else "")


class _Context:
    """The values of one skill or missile at one level."""

    def __init__(self, skills: Skills, row: Row, level: int) -> None:
        self._skills, self.row, self.level = skills, row, level

    def column(self, name: str) -> int:
        """Return the value of a table cell."""
        return evaluate(self.row.get(name), self)

    def _parameter(self, number: int) -> int:
        return self.column(f"Param{number}")

    def _pair(self, code: str) -> tuple[int, int]:
        """Return the two parameters behind a code such as ln34, dm91 or ln21."""
        first, second = int(code[2]), int(code[3])
        if code[2:] == "91":
            return self._parameter(9), self._parameter(10)
        if first > second:
            return self._parameter(second + 10), self._parameter(first + 10)
        return self._parameter(first), self._parameter(second)

    def _scaled(self, code: str) -> int:
        """Return a value that grows evenly (ln12) or towards a limit (dm12). It needs a point."""
        if not self.level:
            return 0
        first, second = self._pair(code)
        if code.startswith("dm"):
            return spread(first, second, self.level)
        return first + (self.level - 1) * second

    def damage(self, name: str) -> int:
        """Return damage in 256ths. name: "EMin", "EMax", "MinDam" or "MaxDam"."""
        row = self.row
        lev = {"MinDam": "MinLevDam", "MaxDam": "MaxLevDam"}.get(name, f"{name}Lev")
        if f"{lev}1" not in row:
            lev = {"EMin": "MinELev", "EMax": "MaxELev"}.get(name, lev)
        gains = [row.get(f"{lev}{i}") or 0 for i in range(1, len(DAMAGE_STEPS) + 1)]
        value = growth(row.get(name) or 0, gains, DAMAGE_STEPS, level=self.level)
        return value << (row.get("HitShift") or 0) if self.level else 0

    def length(self) -> int:
        """Return how long elemental damage lasts, in frames."""
        gains = [self.row.get(f"ELevLen{i}") or 0 for i in range(1, len(LENGTH_STEPS) + 1)]
        return growth(self.row.get("ELen") or 0, gains, LENGTH_STEPS, level=self.level)

    def mana(self) -> int:
        """Return the mana cost in 256ths."""
        row = self.row
        cost = (row.get("mana") or 0) + (row.get("lvlmana") or 0) * (self.level - 1)
        return max(cost << (row.get("manashift") or 0), (row.get("minmana") or 0) * PARTS)

    def _mastery(self, code: str) -> int:
        for i in range(1, 15):
            if re.fullmatch(MASTERIES[code], str(self.row.get(f"passivestat{i}"))):
                return self.column(f"passivecalc{i}")
        return 0

    def _missile(self, code: str) -> int:
        """Return a code of the tooltip's own missiles, such as m1en."""
        missile = self._skills.shown_missile(self.row, int(code[1]))
        return self._skills.missile(missile, self.level, MISSILE_CODES[code[2:]])

    def code(self, name: str) -> int:
        """Return the value of a code from skillcalc.txt or misscalc.txt."""
        if name in PLAIN_CODES:
            return PLAIN_CODES[name](self)
        if match := re.fullmatch(r"(?:par|pa)(\d+)", name):
            return self._parameter(int(match[1]))
        if name in MASTERIES:
            return self._mastery(name)
        if re.fullmatch(r"(?:ln|dm)\d\d", name):
            return self._scaled(name)
        if re.fullmatch(r"m[123]\w\w", name):
            return self._missile(name)
        if match := re.fullmatch(r"(clc|pst|ast|ps)(\d+)", name):
            column = COLUMNS[match[1]].format(int(match[2]) or 10)
            return self.column(column)
        msg = f"unknown code {name!r} in a formula of {self.row}"
        raise ValueError(msg)

    def other(self, kind: str, name: str, codes: list[str]) -> int:
        """Return a value of another skill, which has no points, or of a missile."""
        if kind == "miss":
            return self._skills.missile(name, self.level, codes[0])
        if kind == "stat":
            return 0
        row = self._skills.row(name)
        level = self.level if row is self.row else 0
        if kind == "sklvl":
            level = self.code(codes[0])
        return _Context(self._skills, row, level).code(codes[-1])


PLAIN_CODES: dict[str, Callable[[_Context], int]] = {
    "lvl": lambda c: c.level,
    "blvl": lambda c: c.level,
    "usmc": lambda c: c.mana(),
    # A channelled skill takes its cost over two frames.
    "mps": lambda c: divide(c.mana() * FRAMES, 2 * PARTS),
    "toht": lambda c: (c.row.get("ToHit") or 0) + (c.row.get("LevToHit") or 0) * (c.level - 1),
    "len": lambda c: c.column("auralencalc"),
    "rng": lambda c: c.column("aurarangecalc"),
    "rang": lambda c: c.column("Range"),
    "rad": lambda c: c.column("Radius"),
    "edln": lambda c: c.length(),
    "edns": lambda c: c.damage("EMin"),
    "edxs": lambda c: c.damage("EMax"),
    "enms": lambda c: c.damage("EMin"),
    "exms": lambda c: c.damage("EMax"),
    "edmn": lambda c: c.damage("EMin") // PARTS,
    "edmx": lambda c: c.damage("EMax") // PARTS,
    "enma": lambda c: c.damage("EMin") // PARTS,
    "exma": lambda c: c.damage("EMax") // PARTS,
    "pnma": lambda c: c.damage("MinDam") // PARTS,
    "pxma": lambda c: c.damage("MaxDam") // PARTS,
    # The bonus of fire, cold and lightning masteries.
    "mael": lambda _: 0,
}
MISSILE_CODES = {
    "en": "edmn",
    "ex": "edmx",
    "nm": "edmn",
    "xm": "edmx",
    "eo": "edns",
    "ey": "edxs",
    "el": "edln",
    "rn": "rang",
}


@dataclass(frozen=True)
class _Line:
    """One line of a tooltip: its format, its texts and the formulas of its two numbers."""

    kind: int
    single: str
    plural: str
    formulas: tuple[object, object]

    def numbers(self, context: _Context) -> tuple[int, int]:
        first, second = self.formulas
        return evaluate(first, context), evaluate(second, context)


class Skills:
    """Builds the skill list of the page."""

    def __init__(self, game: GameData) -> None:
        """Index the skill, description and missile tables."""
        self._game = game
        self._rows = {r["skill"].lower(): r for r in game.table("skills") if r.get("skill")}
        self._texts = {r["skilldesc"]: r for r in game.table("skilldesc") if r.get("skilldesc")}
        self._missiles = {
            r["Missile"].lower(): r for r in game.table("missiles") if r.get("Missile")
        }
        self._monsters = {r["Id"].lower(): r for r in game.table("monstats") if r.get("Id")}
        self.missile = cache(self._missile)

    def row(self, name: str) -> Row:
        """Return the table row of a skill."""
        return self._rows[name.lower()]

    def shown_missile(self, skill: Row, number: int) -> str:
        """Return the name of a missile that the tooltip of a skill refers to."""
        return self._texts[skill["skilldesc"]][f"descmissile{number}"]

    def _missile(self, name: str, level: int, code: str) -> int:
        """Return a value of a missile. Some missiles take their damage from a skill."""
        row = self._missiles[name.lower()]
        if code.startswith("ed") and row.get("Skill"):
            row = self.row(row["Skill"])
        return _Context(self, row, level).code(code)

    def _raw(self, key: object) -> str:
        """Return a text of the game with its line breaks."""
        return self._game.strings.get(str(key)) or str(key)

    def _text(self, key: object) -> str:
        found = TEXTS.get(str(key)) or self._game.text(key, str(key))
        return UNFINISHED.sub("", found)

    def _read(self, desc: Row, part: str, i: int) -> _Line:
        """Return one line of a tooltip as the table describes it."""
        single = self._text(desc.get(f"{part}texta{i}"))
        other = desc.get(f"{part}textb{i}")
        return _Line(
            kind=desc[f"{part}line{i}"],
            single=single,
            plural=self._text(other) if other else single,
            formulas=(desc.get(f"{part}calca{i}"), desc.get(f"{part}calcb{i}")),
        )

    def _pet_life(self, skill: Row, bonus: int, flat: int) -> int:
        """Return the life of a pet in Hell, on average."""
        monster = self._monsters[skill["summon"].lower()]
        low, high = (monster.get(f"{x}HP(H)") or 0 for x in ("Min", "Max"))
        return (low + high) // 2 * (MIDDLE + bonus) // MIDDLE + flat

    def _show(self, skill: Row, line: _Line, level: int) -> str:
        """Return one line of a tooltip at a level."""
        a, b = line.numbers(_Context(self, skill, level))
        if line.kind == NAMED:
            return line.plural
        if line.kind in DECIMAL:
            shown = decimal(a, b or 1)
            return fill(line.single if shown == "1" else line.plural, [shown])
        if line.kind == LIFE:
            return fill(line.single, [str(self._pet_life(skill, a, b))])
        if PLACEHOLDER.search(line.single):
            return fill(line.single, [str(a), str(b)])
        # A line without a number shows once its value is above 0.
        return line.single if a or line.formulas[0] is None else ""

    def _lines(self, skill: Row, desc: Row) -> Iterator[tuple[str, list[str]]]:
        """List the lines of the tooltip as (text with places for numbers, line per level)."""
        # The game puts the first line at the bottom.
        for part, order in (("desc", range(6, 0, -1)), ("dsc2", range(1, 6))):
            for i in order:
                if desc.get(f"{part}line{i}") in {None, PET_DAMAGE}:
                    continue
                line = self._read(desc, part, i)
                yield line.single, [self._show(skill, line, level) for level in LEVELS]

    def _synergies(self, skill: Row, desc: Row) -> list[str]:
        """Return what each point in another skill adds."""
        context = _Context(self, skill, 1)
        out = []
        for i in range(1, 8):
            kind = desc.get(f"dsc3line{i}")
            if not kind or kind == HEADING:
                continue
            line = self._read(desc, "dsc3", i)
            name = line.plural if desc.get(f"dsc3textb{i}") else ""
            raw = line.formulas[0]
            a, b = line.numbers(context)
            shown = [f"{raw:g}" if isinstance(raw, float) else str(a), str(b)]
            if kind == SYNERGY_DIVIDED:
                shown = [decimal(a, b or 1)]
            out.append(fill(line.single.replace("%s", name), shown))
        return out

    def _skill(self, row: Row) -> Row:
        desc = self._texts[row["skilldesc"]]
        rows, fixed = [], []
        for template, texts in self._lines(row, desc):
            if len(set(texts)) == 1:
                fixed.append(texts[0])
            elif not VALUE.search(template):
                first = next(level for level, text in zip(LEVELS, texts, strict=True) if text)
                fixed.append(f"{template} from level {first}")
            else:
                rows.append(tabulate(template, texts))
        needs = [self.row(row[f"reqskill{i}"]) for i in (1, 2, 3) if row.get(f"reqskill{i}")]
        return {
            "name": self._name(row),
            "cls": row["charclass"],
            "tree": (desc["SkillPage"] - 1) + CLASS_CODES.index(row["charclass"]) * TREES_PER_CLASS,
            "place": [desc["SkillRow"], desc["SkillColumn"]],
            "level": row.get("reqlevel") or 1,
            "needs": [self._name(r) for r in needs],
            "text": description(self._raw(desc.get("str long"))),
            "fixed": [sentence(text) for text in fixed if text and not NOTHING.search(text)],
            "rows": rows,
            "synergies": self._synergies(row, desc),
        }

    def _name(self, row: Row) -> str:
        desc = self._texts[row["skilldesc"]]
        return self._game.text(desc["str name"], row["skill"])

    def skills(self) -> list[Row]:
        """List the skills of every class in the order of the skill trees."""
        rows = [r for r in self._rows.values() if r.get("charclass")]
        return sorted((self._skill(r) for r in rows), key=lambda s: (s["tree"], s["place"]))


def fill(text: str, values: list[str]) -> str:
    """Put numbers into a text of the game, such as "Damage: %+d%%"."""
    left = iter(values)

    def number(match: re.Match[str]) -> str:
        value = next(left, "")
        return f"+{value}" if match[1] and not value.startswith("-") else value

    return PLACEHOLDER.sub(number, text).replace("%%", "%")


def sentence(text: str) -> str:
    """Start a text with a capital letter and put it on one line."""
    line = " ".join(clean(text).split())
    return line[:1].upper() + line[1:]


def description(text: str) -> str:
    """Turn the lines of a skill's text into sentences. The game shows them without full stops."""
    lines = NEW_SENTENCE.sub("\n\n", clean(text))
    return " ".join(f"{sentence(part)}." for part in lines.split("\n\n") if part.strip())


def tabulate(template: str, texts: list[str]) -> Row:
    """Split the lines of all levels into one label and a value per level."""
    head, colon, rest = template.rpartition(": ")
    if colon and VALUE.search(rest) and not VALUE.search(head):
        label, start = head, len(head) + len(colon)
        values = [text[start:] if text else "" for text in texts]
    else:
        label = " ".join(VALUE.sub(" ", template).split())
        found = (re.search(r"[+-]?\d[\d.]*%?(?:-\d+%?)?", text) for text in texts)
        values = [match[0] if match else "" for match in found]
    label, values = with_unit(LABELS.get(template) or sentence(label), values)
    return {"label": label, "values": values}


def with_unit(label: str, values: list[str]) -> tuple[str, list[str]]:
    """Move a unit such as "yards" or "per second" from the values into the label."""
    parts = [value.partition(" ") for value in values if value]
    units = {unit for _, _, unit in parts}
    # The game writes "1 second" and "2 seconds".
    if len({unit.removesuffix("s") for unit in units}) != 1 or units == {""}:
        return label, values
    unit = max(units, key=len).lower()
    joined = f"{label} {unit}" if unit.startswith(("per ", "to ", "(")) else f"{label} ({unit})"
    return joined, [value.partition(" ")[0] for value in values]
