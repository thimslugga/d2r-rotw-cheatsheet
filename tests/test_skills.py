"""Skill values against the per-level tables of d2r.org, build 3.4.95032, read on 2026-12-30."""

from __future__ import annotations

from typing import ClassVar, TYPE_CHECKING

import pytest

from calc import evaluate, FormulaError
from gamedata import GameData
from skills import description, Skills

if TYPE_CHECKING:
    from gamedata import Row


@pytest.fixture(scope="module")
def skills() -> dict[str, Row]:
    return {skill["name"]: skill for skill in Skills(GameData()).skills()}


class OneSkill:
    """Stands in for a skill at level 10 with par1 = 7 and par2 = 3. Fire Bolt has 4 points."""

    values: ClassVar = {"lvl": 10, "par1": 7, "par2": 3, "skill Fire Bolt blvl": 4}

    def code(self, name: str) -> int:
        return self.values[name]

    def other(self, kind: str, name: str, codes: list[str]) -> int:
        return self.values[" ".join((kind, name, *codes))]


@pytest.mark.parametrize(
    ("formula", "value"),
    [
        (None, 0),
        (12, 12),
        ("par1 + lvl*par2", 37),
        ("(lvl < 4) ? 0 : (par2 * (lvl - 3))", 21),
        ("(lvl>=20)?8:((lvl>=10)?6:4)", 6),
        ('"min(24, lvl*5)"', 24),
        ("-par1/2", -3),
        ("skill('Fire Bolt'.blvl)*par1", 28),
        ("(par1/2 + par2", 6),
    ],
)
def test_formulas(formula: object, value: int) -> None:
    assert evaluate(formula, OneSkill()) == value


def test_an_unreadable_formula_stops_the_build() -> None:
    with pytest.raises(FormulaError):
        evaluate("lvl # 2", OneSkill())


def test_every_class_has_thirty_skills(skills: dict[str, Row]) -> None:
    assert len(skills) == 240
    for tree in range(24):
        assert sum(skill["tree"] == tree for skill in skills.values()) == 10


@pytest.mark.parametrize(
    ("line", "expected"),
    [
        (("Bind Demon", "Chance to Bind"), (1, "19%")),
        (("Bind Demon", "Chance to Bind"), (20, "55%")),
        (("Bind Demon", "Mana Cost per second"), (20, "13")),
        (("Inferno", "Average Fire Damage per second"), (20, "217-238")),
        (("Inferno", "Range (yards)"), (1, "5.3")),
        (("Holy Freeze", "Cold Damage to your attack"), (20, "185-190")),
        (("Raise Skeleton", "Skeletons"), (30, "12")),
        (("Summon Goatman", "Mana Cost"), (2, "15.5")),
        # 275 life in Hell, and 35% more for each level after the first.
        (("Summon Goatman", "Life in Hell"), (2, "371")),
        (("Venom", "Poison Damage"), (20, "425-445")),
    ],
)
def test_values_match_d2r_org(
    skills: dict[str, Row], line: tuple[str, str], expected: tuple[int, str]
) -> None:
    (name, label), (level, value) = line, expected
    row = next(r for r in skills[name]["rows"] if r["label"] == label)
    assert row["values"][level - 1] == value


def test_no_text_keeps_a_placeholder(skills: dict[str, Row]) -> None:
    for name, skill in skills.items():
        texts = [skill["text"], *skill["fixed"], *skill["synergies"]]
        texts += [text for r in skill["rows"] for text in (r["label"], *r["values"])]
        assert not [t for t in texts if "%d" in t or "%s" in t], name
        assert all(len(r["values"]) == 40 for r in skill["rows"])


def test_descriptions_become_sentences() -> None:
    assert description("cast\nwith care\nadds fire") == "Cast with care. Adds fire."
