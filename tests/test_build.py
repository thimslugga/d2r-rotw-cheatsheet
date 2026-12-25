"""Checks on the built data. Expected values come from Blizzard's patch notes and the original cheat sheet."""

import html
import re
import sys
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "tools"))
from build import Builder, page
from gamedata import span

ORIGINAL = ROOT / "sources" / "original" / "index.html"


@pytest.fixture(scope="session")
def builder():
    return Builder()


@pytest.fixture(scope="session")
def data(builder):
    return builder.data()


def named(rows, name):
    return next(r for r in rows if r["name"] == name)


def original_rows(table_id: str) -> dict[str, list[int]]:
    source = ORIGINAL.read_text(encoding="utf-8")
    body = source[source.index(f"id='table.{table_id}'") :].split("</table>")[0]
    rows = {}
    for line in body.split("\n"):
        text = html.unescape(re.sub(r"<span class='tool.*|<[^>]+>", " ", line))
        match = re.match(r"\s*(\D.*?)\s+(0(?:\s+\d+(?:\s\*)?)+)\s*$", text)
        if match:
            rows[re.sub(r"\s+", " ", match[1])] = [int(n) for n in re.findall(r"\d+", match[2])]
    return rows


@pytest.mark.parametrize(
    ("item", "line"),
    [
        ("Veil of Steel", "+2 to All Skills"),
        ("Veil of Steel", "Physical Damage Received Reduced by [15-25]%"),
        ("Dimoak's Hew", "+[100-150]% Enhanced Damage"),
        ("The Atlantean", "+[2-5] to Zeal (Paladin Only)"),
        ("The Impaler", "Repairs 1 Durability in 4 Seconds"),
        ("Ethereal Edge", "+2-198 to Maximum Damage (Based on Character Level)"),
        ("Grim's Burning Dead", "15% Reanimate as: Burning Dead Archer"),
        ("Lava Gout", "Cannot Be Frozen"),
        ("Executioner's Justice", "25% Chance to cast level 13 Amplify Damage when you Kill an Enemy"),
    ],
)
def test_uniques_match_the_3_4_patch_notes(data, item, line):
    unique = named(data["uniques"], item)
    assert line in unique["stats"]
    assert unique["tag"] == "S16"


def test_eternity_matches_the_3_4_patch_notes(data):
    word = named(data["runewords"], "Eternity")
    stats = word["variants"][0]["stats"]
    assert "Bows and crossbows" in word["on"]
    assert {"+30% Increased Attack Speed", "+[300-390]% Enhanced Damage", "+5 to Revive"} <= set(stats)
    assert "+3-297 to Maximum Damage (Based on Character Level)" in stats


def test_runeword_totals_include_the_runes_per_slot(data):
    spirit = {v["on"]: v["stats"] for v in named(data["runewords"], "Spirit")["variants"]}
    assert "7% Life stolen per hit" in spirit["Swords"]
    assert "Cold Resist +35%" in spirit["Shields"]
    assert "Hit Causes Monster to Flee +25%" in named(data["runewords"], "White")["variants"][0]["stats"]


def test_disabled_recipes_are_left_out(data):
    assert not [c for c in data["cube"] if "Worldstone" in c["in"] and "Magic" in c["in"]]
    renewed = {c["out"]: c["in"] for c in data["cube"] if c["group"] == "Sunder charms"}
    assert len(renewed) == 6
    assert renewed["Renewed Black Cleft"].count("Worldstone Shard") == 3
    assert renewed["Renewed Cold Rupture"].startswith("Latent Cold Rupture + Lum Rune + Perfect Sapphire")


def test_recipe_text_names_the_runes_it_uses(builder):
    """Recipe descriptions are hand-written in the game files and some are stale."""
    for recipe in builder.recipes:
        if "Uber Ancient" in recipe["description"]:
            continue
        for i in range(1, 8):
            match = re.match(r'"?(r\d\d)\b', str(recipe.get(f"input {i}")))
            if match:
                assert builder.rune_name(match[1]) in recipe["description"]


@pytest.mark.skipif(not ORIGINAL.exists(), reason="sources not fetched")
@pytest.mark.parametrize("kind", ["fcr", "fhr", "fbr"])
def test_breakpoints_match_the_original(data, kind):
    ours = [[p[0] for p in r["points"]] for r in data["breakpoints"][kind]["rows"]]
    theirs = original_rows(kind)
    assert len(theirs) >= 12
    for label, points in theirs.items():
        assert any(o[: len(points)] == points for o in ours), label


def test_every_area_and_zone_is_named(data):
    assert len(data["zones"]) == 34
    known = {a["id"] for a in data["areas"]}
    assert all(set(z) - set(range(67, 73)) <= known for z in data["zones"])
    assert named(data["areas"], "Pit Level 1")["levels"] == [7, 39, 85]


def test_unknown_property_is_an_error(builder):
    with pytest.raises(KeyError):
        builder.g.expand("not-a-property", None, 1, 1)


def test_ranges():
    assert span(5, 5) == "5"
    assert span(5, 10) == "[5-10]"
    assert span(-90, -70) == "[-90 to -70]"


def test_page_is_self_contained(data):
    text = page(data)
    assert not re.search(r"<(script|link|img)[^>]+(src|href)=[\"']https?:", text)
    assert text.count("</script>") == 4
    assert text.isascii()
