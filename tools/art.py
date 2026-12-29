"""Which picture belongs to which item, boss and quest."""

from __future__ import annotations

from typing import TYPE_CHECKING

from gamedata import GameDataError, read_json, ROOT

if TYPE_CHECKING:
    from gamedata import Row

PICTURES = ROOT / "web" / "assets" / "items"


def load() -> dict[str, dict[str, str]]:
    """Return the picture of each name, by kind of thing.

    "named" holds materials and bosses, "icons" the runes and gems by their name in the scripts.
    "colors" is not about items: it says which picture gives a "colored-..." one its colors.
    """
    return read_json(ROOT / "data" / "art.json")


def attach(rows: list[Row], pictures: dict[str, str]) -> None:
    """Add the picture's name to each row.

    Raises:
        GameDataError: A row has no picture, or a picture has no row.
    """
    unmatched = {row["name"] for row in rows} ^ set(pictures)
    if unmatched:
        msg = f"data/art.json does not match the items: {sorted(unmatched)}"
        raise GameDataError(msg)
    for row in rows:
        row["art"] = pictures[row["name"]]
