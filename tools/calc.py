"""Evaluate the formulas of the skill and missile tables, such as "(lvl < 4) ? 0 : par2 * 3".

Everything is whole numbers, and a division drops the fraction, as in the game.
"""

from __future__ import annotations

import re
from typing import Protocol, TYPE_CHECKING

if TYPE_CHECKING:
    from collections.abc import Callable

TOKEN = re.compile(r"\s*(?:(\d+)|([a-z]\w*)|'([^']*)'|(<=|>=|==|!=|[-+*/()?:<>,.]))", re.IGNORECASE)
COMPARISONS: dict[str, Callable[[int, int], bool]] = {
    "<": lambda a, b: a < b,
    ">": lambda a, b: a > b,
    "<=": lambda a, b: a <= b,
    ">=": lambda a, b: a >= b,
    "==": lambda a, b: a == b,
    "!=": lambda a, b: a != b,
}
CHOICES = {"min": min, "max": max}


class Names(Protocol):
    """Gives the values of the names in a formula."""

    def code(self, name: str) -> int:
        """Return a value of the skill itself, such as "lvl" or "par3"."""
        ...

    def other(self, kind: str, name: str, codes: list[str]) -> int:
        """Return a value of something else: skill('Name'.code), miss(...) or sklvl(...)."""
        ...


class FormulaError(ValueError):
    """A formula has a part that this module does not understand."""


def divide(a: int, b: int) -> int:
    """Divide and drop the fraction, towards zero."""
    if not b:
        return 0
    size = abs(a) // abs(b)
    return size if (a < 0) == (b < 0) else -size


class _Parser:
    """Reads a formula once from left to right, and works it out on the way."""

    def __init__(self, text: str, names: Names) -> None:
        self._names = names
        self._tokens: list[tuple[str, str]] = []
        at, text = 0, text.strip().strip('"').strip()
        while at < len(text):
            found = TOKEN.match(text, at)
            if not found:
                msg = f"cannot read {text[at:]!r} in {text!r}"
                raise FormulaError(msg)
            kind = ("number", "name", "text", "sign")[(found.lastindex or 1) - 1]
            self._tokens.append((kind, found[found.lastindex or 1]))
            at = found.end()
        self._at = 0

    def _peek(self) -> tuple[str, str]:
        return self._tokens[self._at] if self._at < len(self._tokens) else ("end", "")

    def _next(self) -> tuple[str, str]:
        token = self._peek()
        self._at += 1
        return token

    def _accept(self, *signs: str) -> str | None:
        kind, value = self._peek()
        if kind == "sign" and value in signs:
            self._at += 1
            return value
        return None

    def choice(self) -> int:
        """Read "a ? b : c", or only a."""
        value = self._comparison()
        if not self._accept("?"):
            return value
        first = self.choice()
        self._accept(":")
        second = self.choice()
        return first if value else second

    def _comparison(self) -> int:
        value = self._sum()
        while sign := self._accept(*COMPARISONS):
            value = int(COMPARISONS[sign](value, self._sum()))
        return value

    def _sum(self) -> int:
        value = self._product()
        while sign := self._accept("+", "-"):
            term = self._product()
            value = value + term if sign == "+" else value - term
        return value

    def _product(self) -> int:
        value = self._atom()
        while sign := self._accept("*", "/"):
            factor = self._atom()
            value = value * factor if sign == "*" else divide(value, factor)
        return value

    def _atom(self) -> int:
        if self._accept("-"):
            return -self._atom()
        if self._accept("("):
            value = self.choice()
            # Some formulas in the table lack their last bracket.
            self._accept(")")
            return value
        kind, value = self._next()
        if kind == "number":
            return int(value)
        if kind != "name":
            msg = f"unexpected {value or 'end'!r} in a formula"
            raise FormulaError(msg)
        return self._call(value) if self._accept("(") else self._names.code(value.lower())

    def _call(self, name: str) -> int:
        if name in CHOICES:
            values = [self.choice()]
            while self._accept(","):
                values.append(self.choice())
            self._accept(")")
            return CHOICES[name](values)
        _, target = self._next()
        codes = []
        while self._accept("."):
            codes.append(self._next()[1].lower())
        self._accept(")")
        return self._names.other(name, target, codes)


def evaluate(formula: object, names: Names) -> int:
    """Return the value of a table cell: a number, a formula, or nothing for 0."""
    if formula is None:
        return 0
    if isinstance(formula, (int, float)):
        return int(formula)
    return _Parser(str(formula), names).choice()
