// Every item with Magic Find, by the slot it goes into.

import { runewordGear, setGear, uniqueGear } from './gear-list.js';

/** [id, name, the item type that goes there] */
export const SLOTS = [
  ['helm', 'Helm', 'helm'],
  ['armor', 'Body armor', 'tors'],
  ['weapon', 'Weapon', 'weap'],
  ['shield', 'Shield', 'shld'],
  ['gloves', 'Gloves', 'glov'],
  ['belt', 'Belt', 'belt'],
  ['boots', 'Boots', 'boot'],
  ['amulet', 'Amulet', 'amul'],
  ['ring', 'Ring', 'ring'],
];
const LEVEL_99 = 99;
const hasMagicFind = (lines) => LOOT.magicFindOf(lines, LEVEL_99)[1] > 0;
const withMagicFind = (gear) => hasMagicFind(gear.lines);

/** The sets that have Magic Find. All their items count, because they lead to a bonus. */
const setsWithMagicFind = () =>
  D2.sets.filter(
    (s) => LOOT.setBonuses(s, LEVEL_99).length || s.items.some((i) => hasMagicFind(i.stats)),
  );

const best = (gear) => LOOT.magicFindOf(gear.lines, LEVEL_99)[1];
let all;
/** The gear for an item type, the most Magic Find first. */
export function gearFor(type) {
  all ??= [
    ...uniqueGear().filter(withMagicFind),
    ...setGear(setsWithMagicFind()),
    ...runewordGear().filter(withMagicFind),
  ].toSorted((a, b) => best(b) - best(a) || a.name.localeCompare(b.name));
  return all.filter((gear) => gear.is.includes(type));
}
