# Facts ledger (append-only)

2026-12-25 entries. Newer entries supersede older ones.

- Current patch: 3.4, rolled out from 2026-11-09. Ladder Season 16 started 2026-11-13 17:00 PST. Source: https://news.blizzard.com/en-us/article/24316567/diablo-ii-resurrected-ladder-season-16
- Patch 3.3 / Season 15 started 2026-08-21. Source: https://news.blizzard.com/en-us/article/24296140/diablo-ii-resurrected-ladder-season-15-has-concluded
- Patch 3.2 / Season 14 started 2026-05-22. Source: https://news.blizzard.com/en-us/article/24261478/diablo-ii-resurrected-ladder-season-14-has-concluded
- From 2026-11-16 online LoD characters cannot be converted to RotW. Source: 3.4 notes above.
- Season flags in the data: item with firstLadderSeason = lastLadderSeason = 16 is the 3.4 change that applies to online ladder and offline only; last < 16 means it is now in RotW non-ladder too. Source: d2data json/*.json compared with 3.3 and 3.4 notes.
- Game data: blizzhackers/d2data 51e7826e67515f4a84583ebaa882339aeeb99758 (MIT, pushed 2026-11-24). json/ = RotW rules, json/base/ = LoD rules. Eternity and Veil of Steel in it match the 3.4 notes. Source: jq on sources/d2data/json.
- 99 enabled runewords in RotW, 94 in base. Source: jq on runes.json (complete==1).
- original: Michaelangel007/d2_cheat_sheet 91144f428e03bddf3868d79b91f1a5f352502042, v1.119, Unlicense.
- zh fork: fcpowerup/d2r-cheat-sheet-zh 3085849a6f01d405a83bb903ded77e8341f780ac, translation of v1.119, aligned to patch 3.2, no licence. README says translation and layout only.
- ias-warren: Warren1001/IAS_Calculator dbe56ef1057fa5f8a7b46f6db295368a85ec68a0, v1.2.6, D2R 3.3, NO licence: do not copy code; use as test oracle only.
- speedrun: minimapletinytools/d2r-speedrun-cheatsheet aee19d2d0b78bf4516dd34715f35b22709c9309f, MIT.
- d2.lc/IAS: backup of the ingame.de calculator, pre-2.4 rules, no Warlock. Maxroll attack-speed page updated 2026-02-10 (article, all rights reserved).
- Swordguard defense per level: data has ac/lvl par 64 (8 to 792); the 3.4 notes say +7-779. We show the data value. Source: uniqueitems.json 2026-12-25.
- FCR/FHR/FBR rows of the original all reproduce from ceil(256*F/floor(AS*(base+E)/100))-1, base 100 (FCR, E capped at 75) or 50 (FHR/FBR, no cap), except Amazon 1H block. Warlock FBR row in the original stops at 86; formula gives 174 and 600 too. Source: scratch fit 2026-12-25; repeated in tests.
- Start-frame bonus (Amazon/Sorceress normal attack) is 0 in wereform: UNITS_GetFrameBonus converts mode and returns 0 for non-player units. Warren v1.2.6 still applies it; d2.lc does not. We follow the engine. Source: ThePhrozenKeep/D2MOO source/D2Common/src/Units/Units.cpp (MIT), read 2026-12-25.
- IAS engine vs Warren v1.2.6: 87100 setups, 462781 oracle rows, 515 known wereform start-frame differences, 0 class/form/skill groups differ. Source: tests/ias-oracle.mjs, run 2026-12-25. Fury first hit is one frame shorter per Warren's in-game tests.
- Hellforge runes: Normal El-Amn, Nightmare Sol-Um, Hell Hel-Gul, 1 in 11 each. Source: https://www.purediablo.com/diablo-2/diablo-2-rune-farming and four other wikis (web search 2026-12-25); Maxroll alone says Normal caps at Sol.
- cubemain.json: recipes that add Worldstone Shards to magic items have enabled=0, so they are not in the game. Sunder recipe uses "PreCrafted X" (Latent) and 1 shard, except Black Cleft (3 shards). The description column is stale for these; use the inputs. Source: jq on cubemain.json.
- 2026-12-25: project folder renamed from d2r-cheat-sheet to d2r-rotw-cheatsheet. Source: user stated. The browser storage key stays "d2r-cheat-sheet" so saved data is kept.
- 2026-12-25: browser storage key renamed to "d2r-rotw-cheatsheet"; supersedes the note above. Source: user stated the old one was never used.
- 2026-12-25: affix level, affix eligibility and weights, rare affix counts, magic prefix/suffix split, maxac+1 for enhanced defense, ethereal x1.5 and "sets never ethereal": blizzhackers/d2data item-drop-spec.md sections 11.5-11.7, 11.9, 12.1 (written for 1.14d; applied to the 3.4 tables).
- An upgraded unique rolls its new base normally, without the +1: 22 published best values in the original's README match (tests/items.test.js).
- Circlet and Coronet +2 class skills need item level 87 and 82 (affix level 90 minus magic level 3 and 8). The original's 92 and 87 are gamble character levels.
- Harrogath tools (defcalc, affixcalc, valuecalc; read 2026-12-25): 1.14d, no licence, no Warlock. Ideas only, no code or numbers used. valuecalc is the author's fixed weights turned into d2jsp forum gold; not built.
- blizzhackers/diablo2-tools-utilities 9fe49481b5fa0812a465072a6d381cfb13e42a46: LoD 1.13/1.14 Windows binaries, CD-key tools, bot links. No licence, nothing used.
- 2026-12-25: ring points. Maximums, verdicts, prices: https://us.forums.blizzard.com/en/d2r/t/general-guide-to-ring-valuation/162050 (prices dated 9.7.2023). Strength 13/7, Mana 61/31, single resist 21/11: user quoted Traderie's table. Attack Rating 101/81 and dual leech: text and examples in https://traderie.com/diablo2resurrected/guides/5-point-rings. The table itself could not be retrieved; the other thresholds use its one-third rule. Maximums confirmed against magicprefix.json and magicsuffix.json.
- The game adds All Resistances into each single resist, so a ring can show Fire 36. Source: Traderie guide, ring 3.
- 2026-12-25: default ring rule is 66% = 1 point, 33% = half, leech not counted, from https://diablo2.io/forums/rare-ring-guide-ladder-t883855.html (user supplied; 7-13 Strength is half a point). Traderie's thresholds are a second option because the two guides disagree.
