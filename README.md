# D2R Cheat Sheet

An offline cheat sheet for Diablo II: Resurrected, current for patch 3.4 (Reign of the Warlock, Ladder Season 16).

Use it at <https://thimslugga.adamkaminski.com/d2r-rotw-cheatsheet/>, or open `dist/index.html` in any browser. It is one file with no network access, so it can be copied to a phone or a Steam Deck.

## Contents

- Runes, 99 runewords, uniques, sets, bases with sockets by item level, gems, and every enabled cube recipe
- Rune counts, "can make" filter, and starred runewords with a shopping list
- All 240 class skills with their values at every level and the bonuses between them
- Every quest with its reward, and the permanent rewards added up
- FCR, FHR and FBR breakpoints, the frame a spell goes off, and calculators for attack speed, chance to hit, block and defense
- Combat mechanics: damage order, limits, breaking immunities, Crushing Blow, Open Wounds, steal, and what changes in PvP
- Shrines, and a notice while a Blizzard event runs
- Magic Find: a calculator, the gear that has it, and the odds of any unique or set item from 13 kinds of Hell monster
- Mana regeneration: a calculator, and the gear that brings mana back
- Experience: a calculator for a full clear of every area, terror zones included, and the level penalties
- Crafting guide, and magic and rare items players keep, with the levels they need
- Affix calculator: what a magic, rare or crafted item can roll, and the odds of the affixes and values you want
- Staff mod calculator: the odds of bonuses to single skills on wands, orbs, claws and the rest
- Rare ring value by the original 6-point table, with two other rules to choose from
- Area levels, map directions, Hell immunities, terror zone groups, Heralds, Colossal Ancients, ubers, and a speedrun route

Your counts and ticks are stored in the browser. A copy of the file on another device starts empty.

## Build

The tools and their versions are in `mise.toml`.

```bash
mise install       # just, uv, node and the linters
just setup         # Python environment
just install-hooks # git hooks: file checks, secrets, commit messages
just fetch-sources # download the pinned sources
just build         # write dist/index.html
just check         # formatting, lints, build and tests
```

Run `just` for the other recipes, such as `fmt`, `test-coverage`, `test-attack-speed` and `test-browser`.

The page is published from `dist/` when a push to `main` changes it. Run `just build` and commit `dist/index.html` with your change.

## How it is put together

Item, area and recipe data comes from the extracted game tables in [d2data](https://github.com/blizzhackers/d2data), not from another cheat sheet. Text and picks that are not in the tables are in `data/curated.json`. The Credits section of the page lists every source.

## Update for a new patch

1. Put the new d2data commit in `scripts/fetch-sources.sh`, move the old `sources/d2data` away, and run `just fetch-sources`.
2. Update `season` and `whatsNew` in `data/curated.json` from Blizzard's patch notes.
3. Run `just check`. A property the formatter does not know stops the build.
4. If attack speed changed, update Warren's commit too and run `just test-attack-speed`.

## Known limits

- Attack speed for a Warlock holding a two-handed weapon in one hand uses the two-handed animation. No source gives a separate timing.
- The Amazon one-handed block row is copied from the original sheet. It is the only breakpoint row that the engine formula did not reproduce.
- Immunities come from each area's monster list. Bosses and random modifiers can add more.
- Affix odds leave out one tiny engine quirk (one extra point of weight on the last eligible affix) and do not cover staff mods. The affix count of crafted items comes from community tables, not game data.
- Drop odds leave out terror zones, Heralds and the once per game limit on uniques.
- Super chest odds come from the code of patch 1.10. No source confirms them for the current version.
- Ring points are community opinion. Under the Traderie rule, the thresholds for Dexterity, Life, Replenish Life, Minimum Damage and All Resistances follow the guides' one-third rule, because the full table was not available.
- Map directions, shopping levels and leveling advice are community knowledge from the original sheets, not game data.

## Look

The page borrows the game's own interface: item cards are drawn as in-game tooltips, with the game's quality colors. `web/assets/` holds the two typefaces (Metamorphous and Alegreya Sans, SIL OFL 1.1, cut down to ASCII), the stone texture that `tools/make_stone.py` generates, the armor picture, and the item pictures. `url(asset:name)` in `web/style.css` is replaced with the file at build time.
