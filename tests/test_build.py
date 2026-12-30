"""Checks on the built data.

Expected values come from Blizzard's patch notes and the original cheat sheet.
"""

from __future__ import annotations

import html
import json
import re
from typing import TYPE_CHECKING

import pytest

from build import collect, main
from crafting import CraftingLists
from drops import Drops, monster_groups
from gamedata import GAME_TABLES, GameData, ROOT
from items import ItemLists
from odds import ItemOdds
from page import render
from stats import span, StatText

if TYPE_CHECKING:
    from collections.abc import Iterable
    from pathlib import Path

    from gamedata import Row

ORIGINAL = ROOT / "sources" / "original" / "index.html"


@pytest.fixture(scope="session")
def data() -> Row:
    return collect()


@pytest.fixture(scope="session")
def text() -> StatText:
    return StatText(GameData())


def named(rows: Iterable[Row], name: str) -> Row:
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
        (
            "Executioner's Justice",
            "25% Chance to cast level 13 Amplify Damage when you Kill an Enemy",
        ),
    ],
)
def test_uniques_match_the_3_4_patch_notes(data: Row, item: str, line: str) -> None:
    unique = named(data["uniques"], item)
    assert line in unique["stats"]
    assert unique["tag"] == "S16"


def test_eternity_matches_the_3_4_patch_notes(data: Row) -> None:
    word = named(data["runewords"], "Eternity")
    stats = word["variants"][0]["stats"]
    assert "Bows and crossbows" in word["on"]
    assert {"+30% Increased Attack Speed", "+[300-390]% Enhanced Damage", "+5 to Revive"} <= set(
        stats
    )
    assert "+3-297 to Maximum Damage (Based on Character Level)" in stats


def test_runeword_totals_include_the_runes_per_slot(data: Row) -> None:
    spirit = {v["on"]: v["stats"] for v in named(data["runewords"], "Spirit")["variants"]}
    assert "7% Life stolen per hit" in spirit["Swords"]
    assert "Cold Resist +35%" in spirit["Shields"]
    assert (
        "Hit Causes Monster to Flee +25%"
        in named(data["runewords"], "White")["variants"][0]["stats"]
    )


def test_disabled_recipes_are_left_out(data: Row) -> None:
    assert not [c for c in data["cube"] if "Worldstone" in c["in"] and "Magic" in c["in"]]
    renewed = {c["out"]: c["in"] for c in data["cube"] if c["group"] == "Sunder charms"}
    assert len(renewed) == 6
    assert renewed["Renewed Black Cleft"].count("Worldstone Shard") == 3
    assert renewed["Renewed Cold Rupture"].startswith(
        "Latent Cold Rupture + Lum Rune + Perfect Sapphire"
    )


def test_recipe_text_names_the_runes_it_uses(text: StatText) -> None:
    """Recipe descriptions are hand-written in the game files and some are stale."""
    items = ItemLists(text, {})
    for recipe in CraftingLists(text).recipes:
        if "Uber Ancient" in recipe["description"]:
            continue
        for i in range(1, 8):
            match = re.match(r'"?(r\d\d)\b', str(recipe.get(f"input {i}")))
            if match:
                assert items.rune_name(match[1]) in recipe["description"]


@pytest.mark.skipif(not ORIGINAL.exists(), reason="sources not fetched")
@pytest.mark.parametrize("kind", ["fcr", "fhr", "fbr"])
def test_breakpoints_match_the_original(data: Row, kind: str) -> None:
    ours = [[p[0] for p in r["points"]] for r in data["breakpoints"][kind]["rows"]]
    theirs = original_rows(kind)
    assert len(theirs) >= 12
    for label, points in theirs.items():
        assert any(o[: len(points)] == points for o in ours), label


def test_wereform_breakpoints_match_maxroll(data: Row) -> None:
    """The original sheet has the two block rate rows the wrong way round."""
    published = {
        ("fbr", "Druid, werewolf"): [[0, 9], [7, 8], [15, 7], [27, 6], [48, 5], [86, 4]],
        ("fbr", "Druid, werebear"): [
            [0, 12],
            [5, 11],
            [10, 10],
            [16, 9],
            [27, 8],
            [40, 7],
            [65, 6],
            [109, 5],
        ],
        ("fhr", "Druid, werewolf"): [[0, 7], [9, 6], [20, 5], [42, 4], [86, 3], [280, 2]],
        ("fcr", "Druid, werewolf"): [
            [0, 16],
            [6, 15],
            [14, 14],
            [26, 13],
            [40, 12],
            [60, 11],
            [95, 10],
            [157, 9],
        ],
    }
    for (kind, label), points in published.items():
        row = next(r for r in data["breakpoints"][kind]["rows"] if r["label"] == label)
        assert [list(p) for p in row["points"]][: len(points)] == points


def test_cast_frames_match_maxroll(data: Row) -> None:
    """Maxroll lists the frame a spell goes off at each step of either kind."""
    published = {
        "Amazon, bow": "0:10 14:9 32:8 68:7 152:6",
        "Assassin": "0:9 15:8 39:7 86:6",
        "Barbarian": "0:9 15:8 39:7 86:6",
        "Druid": "0:10 11:9 30:8 63:7 142:6",
        "Druid, werewolf": "0:8 10:7 37:6 95:5",
        "Druid, werebear": "0:9 7:8 26:7 63:6 163:5",
        "Necromancer": "0:8 18:7 48:6 125:5",
        "Paladin": "0:9 15:8 39:7 86:6",
        "Sorceress": "0:7 20:6 63:5 200:4",
        "Act 3 mercenary": "0:7 20:6 63:5 200:4",
    }
    ours = {
        r["label"]: " ".join(f"{fcr}:{frame}" for fcr, frame in r["points"])
        for r in data["breakpoints"]["cast"]["rows"]
    }
    assert {label: ours[label] for label in published} == published


def test_shrines_and_boss_steal_follow_the_tables(data: Row) -> None:
    assert len(data["shrines"]) == 19
    assert named(data["shrines"], "Resist Fire")["lasts"] == 144
    assert named(data["shrines"], "Armor")["reset"] == 240
    assert named(data["shrines"], "Experience")["reset"] == 0
    assert named(data["bosses"], "Mephisto")["drain"] == [100, 0, 0]
    assert named(data["bosses"], "Baal")["drain"] == [100, 50, 20]


def test_armor_looks_cover_all_body_armor_and_tiers_look_alike(data: Row) -> None:
    game = GameData()
    parts = ("rArm", "lArm", "Torso", "Legs", "rSPad", "lSPad")
    armor = {game.item_name(c): r for c, r in game.items.items() if r["type"] == "tors"}
    assert sorted(name for tiers in data["armorLooks"] for name in tiers) == sorted(armor)
    for tiers in data["armorLooks"]:
        assert len({tuple(armor[name].get(p) for p in parts) for name in tiers}) == 1


def test_every_item_picture_has_a_file_and_every_file_is_used(data: Row) -> None:
    files = {name.removeprefix("item-") for name in data["icons"] if name.startswith("item-")}
    items = [i for s in data["sets"] for i in s["items"]]
    rows = [
        *data["uniques"],
        *data["bases"],
        *data["quests"],
        *data["shrines"],
        *data["mercs"],
        *data["skills"],
        *items,
    ]
    assert {r["art"] for r in rows} | set(data["itemArt"].values()) == files


def test_event_areas_exist_and_have_monsters(data: Row) -> None:
    areas = {a["id"]: a for a in data["areas"]}
    event = named(data["events"], "22 Nights of Terror")
    assert len(event["areas"]) == 19
    assert all(areas[i]["levels"] for i in event["areas"])


def test_every_area_and_zone_is_named(data: Row) -> None:
    assert len(data["zones"]) == 34
    known = {a["id"] for a in data["areas"]}
    assert all(set(z) - set(range(67, 73)) <= known for z in data["zones"])
    assert named(data["areas"], "Pit Level 1")["levels"] == [7, 39, 85]


def test_quests_match_the_game_and_link_to_real_areas(data: Row) -> None:
    strings = json.loads(
        (ROOT / "sources/d2data/json/allstrings-eng.json").read_text(encoding="utf-8")
    )
    official = {
        (int(key[5]), text)
        for key, text in strings.items()
        if re.fullmatch(r"qstsa[1-5]q[1-6]", key)
    }
    assert {(q["act"], q["name"]) for q in data["quests"]} == official
    areas = {(a["act"], a["name"]) for a in data["areas"]}
    assert all((q["act"], q["area"]) in areas for q in data["quests"])


def test_unknown_property_is_an_error(text: StatText) -> None:
    with pytest.raises(KeyError):
        text.expand(("not-a-property", None, 1, 1))


def test_ranges() -> None:
    assert span(5, 5) == "5"
    assert span(5, 10) == "[5-10]"
    assert span(-90, -70) == "[-90 to -70]"


def test_page_is_self_contained(data: Row) -> None:
    text = render(data)
    assert not re.search(r"<(script|link|img)[^>]+(src|href)=[\"']https?:", text)
    assert text.count("</script>") == 8
    assert text.isascii()


def test_build_without_sources_fails_with_a_hint(
    monkeypatch: pytest.MonkeyPatch, capsys: pytest.CaptureFixture[str], tmp_path: Path
) -> None:
    monkeypatch.setattr("build.GAME_TABLES", tmp_path / "missing")
    assert main([]) == 1
    assert "fetch-sources.sh" in capsys.readouterr().err


def test_data_option_prints_json_and_writes_nothing(
    monkeypatch: pytest.MonkeyPatch, capsys: pytest.CaptureFixture[str], tmp_path: Path
) -> None:
    monkeypatch.setattr("build.OUTPUT", tmp_path / "index.html")
    assert main(["--data"]) == 0
    assert len(json.loads(capsys.readouterr().out)["runewords"]) == 99
    assert not list(tmp_path.iterdir())


def test_original_sunder_charms_drop_only_without_the_expansion(data: Row) -> None:
    originals = [
        u for u in data["uniques"] if "without Reign of the Warlock" in (u["source"] or "")
    ]
    assert {u["name"] for u in originals} == {
        "Black Cleft",
        "Bone Break",
        "Cold Rupture",
        "Crack of the Heavens",
        "Flame Rift",
        "Rotting Fissure",
    }


def test_451_poison_charm_adds_rates_and_durations() -> None:
    game = GameData()
    affixes = [
        next(r for r in game.table(table) if r.get("Name") == name and r.get("itype1") == "scha")
        for table, name in (("magicprefix", "Pestilent"), ("magicsuffix", "of Anthrax"))
    ]
    rate = sum(a["mod1min"] for a in affixes)
    frames = sum(a["mod1param"] for a in affixes)
    assert (rate * frames // 256, frames / 25) == (451, 12)


@pytest.mark.parametrize(
    ("tables", "charm"), [("base/", "Cold Rupture"), ("", "PreCrafted Cold Rupture")]
)
def test_each_mode_drops_its_own_sunder_charms(tables: str, charm: str) -> None:
    path = GAME_TABLES / f"{tables}treasureclassex.json"
    classes = json.loads(path.read_text(encoding="utf-8")).values()
    sunder = next(c for c in classes if c["Treasure Class"] == "Sunder Charms")
    assert charm in sunder.values()


def test_key_chances_follow_the_treasure_classes(data: Row) -> None:
    """The Countess makes 5 picks, each with a key at 1 in 68 for one player."""
    assert data["keyChances"]["Key of Terror"][0] == round(1 / (1 - (67 / 68) ** 5))
    assert data["keyChances"] == {
        "Key of Terror": [14, 10],
        "Key of Hate": [12, 8],
        "Key of Destruction": [13, 9],
    }


def test_empty_picks_follow_the_drop_specification(data: Row) -> None:
    """Section 8.4 works out NoDrop 100 against 60 as 10 for four players."""
    assert data["emptyPicks"][0] == round(100 * 100 / 160)
    assert data["emptyPicks"][-1] == round(100 * 10 / 70)


def test_counted_monsters_add_up_to_the_total_of_each_area() -> None:
    drops = Drops(GameData())
    for area in filter(None, drops.levels.values()):
        packs = sum(count for *_, count in monster_groups(area))
        bosses = sum(boss["total"] for boss in area.get("superuniques", {}).values())
        assert packs + bosses == pytest.approx(area.get("total", 0), abs=0.01)


def test_mercenary_gear_exists(data: Row) -> None:
    sets = [i for s in data["sets"] for i in s["items"]]
    known = {
        f"{k}:{i['name']}"
        for k, rows in (("w", data["runewords"]), ("u", data["uniques"]), ("s", sets))
        for i in rows
    }
    assert {i for g in data["mercGear"] for i in [*g["start"], *g["best"]]} <= known


def test_set_classes_correct_the_game_table(data: Row) -> None:
    classes = {s["name"]: s["cls"] for s in data["sets"]}
    assert classes["Sander's Folly"] == "nec"
    assert classes["Horazon's Splendor"] == "war"
    assert classes["Warlord's Glory"] is None


def test_only_warlords_glory_does_not_drop(data: Row) -> None:
    limited = [s["name"] for s in data["sets"] if any(i["source"] for i in s["items"])]
    assert limited == ["Warlord's Glory"]


def test_socket_recipes_have_their_own_group(data: Row) -> None:
    results: dict[str, list[str]] = {}
    for recipe in data["cube"]:
        results.setdefault(recipe["group"], []).append(recipe["out"])
    assert {"Clear Sockets on Item", "Add 1 Socket to Rare Item"} <= set(results["Sockets"])
    assert len(results["Sockets"]) == 9
    assert not [r for r in results["Repair"] if "Socket" in r]
    assert all(r.startswith("Portal to") for r in results["Portals"])
    assert len(results["Re-rolls: magic and rare items"]) == 3


def test_no_recipe_is_left_without_a_group(data: Row) -> None:
    assert "Other" not in {recipe["group"] for recipe in data["cube"]}


def test_shopping_pictures_and_mercenary_examples_exist(data: Row) -> None:
    known = {b["name"] for b in data["bases"]} | set(data["itemArt"])
    assert {x["picture"] for x in data["shopping"]} <= known
    assert {g["example"] for g in data["mercGear"]} <= known


def test_mercenaries_wear_gear_from_these_levels(data: Row) -> None:
    levels = {(m["act"], m["code"]): m["levels"] for m in data["mercWear"]}
    # By hand from hireling.json, with 1.75 Strength per level: Partizan 113 from 57 at level 9,
    # Thresher 152 from 117 at level 43, Colossus Voulge 210 from 173 at level 75.
    assert [levels[2, code][0] for code in ("9pa", "7s8", "7vo")] == [41, 63, 97]
    assert levels[2, "uar"] == [None, None]
    for normal, ethereal in levels.values():
        assert normal is None or ethereal <= normal


def test_every_popular_item_drops_somewhere(data: Row) -> None:
    items = {u["name"]: u for u in data["uniques"]}
    items |= {i["name"]: i for group in data["sets"] for i in group["items"]}
    for name in data["popularDrops"]:
        item = items[name]
        assert any(
            source["level"] >= item["qlvl"] and any(d[0] == item["code"] for d in source["drops"])
            for source in data["odds"]["sources"]
        ), name


def test_a_kill_never_drops_more_than_six_items() -> None:
    game = GameData()
    drops = Drops(game)
    for players in (1, 4):
        counts = ItemOdds(game, drops, players).counts("Baal (H)")
        assert 5 < sum(counts.values()) <= 6


def test_a_chance_stops_at_the_first_find() -> None:
    """Simulating 200,000 kills of Duriel gave 1 in 27.8 for his statue, 1 in 3.97 for essences."""
    game = GameData()
    duriel = ItemOdds(game, Drops(game), 1)
    assert 1 / duriel.chance("Duriel (H)", frozenset(["ua2"])) == pytest.approx(27.8, rel=0.03)
    assert 1 / duriel.chance("Duriel (H)", frozenset(["tes"])) == pytest.approx(3.97, rel=0.03)
    # Counting goes on as before after a question about one item.
    assert 5 < sum(duriel.counts("Duriel (H)").values()) <= 6


def test_experience_covers_every_monster_of_an_area(data: Row) -> None:
    for area_id, monsters in data["xpAreas"]["hell"].items():
        counted = sum(count for *_, count in monsters)
        assert counted == pytest.approx(data["population"][area_id]["monsters"], abs=1), area_id


def test_the_cow_king_counts_as_a_unique(data: Row) -> None:
    """Hell Bovines are level 81 in Hell and worth 80. The king and his 8 guards count 5 times."""
    kinds = {kind: count for _, _, kind, count in data["xpAreas"]["hell"][39]}
    assert {(worth, base) for worth, base, *_ in data["xpAreas"]["hell"][39]} == {(80, 81)}
    assert kinds[2] > 9
