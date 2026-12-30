"""Which skills each kind of item can have as a staff mod: a bonus to one skill of its class.

The rule is section 11.8 of sources/d2data/item-drop-spec.md. The odds are in web/items.js.
"""

from __future__ import annotations

from typing import TYPE_CHECKING

if TYPE_CHECKING:
    from gamedata import GameData, Row

# Names players use, where the game's type name is not one.
NAMES = {
    "h2h2": "Assassin claw (exceptional and elite)",
    "head": "Shrunken head",
    "phlm": "Barbarian helm",
}


def staff_mods(game: GameData) -> list[Row]:
    """List the item types with staff mods.

    Each skill is [name, 1 when it can be on the item], in the order of the game's skill table,
    because the game picks them by position in groups of five.
    """
    used = {row["type"] for row in game.items.values() if row.get("spawnable") == 1}
    skills = [r for r in game.table("skills") if r.get("charclass")]
    out = []
    for code, row in game.types.items():
        if not row.get("StaffMods") or code not in used:
            continue
        lineage = game.lineage(code)
        out.append(
            {
                "type": code,
                "name": NAMES.get(code, row["ItemType"]),
                "cls": row["StaffMods"],
                "skills": [
                    [
                        game.skill(s["skill"])["name"],
                        int(not s.get("itypea1") or s["itypea1"] in lineage),
                    ]
                    for s in skills
                    if s["charclass"] == row["StaffMods"]
                ],
            }
        )
    return sorted(out, key=lambda kind: kind["name"])
