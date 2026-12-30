// Every item with Magic Find, by the slot it goes into.

import { AFFIX_BASES } from './affix-bases.js';
import { itemArt } from './html.js';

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
// The slot of a runeword's base type. Every other type is a weapon.
const PROTECTION = {
  tors: 'tors',
  helm: 'helm',
  shld: 'shld',
  head: 'shld',
  grim: 'shld',
  pala: 'shld',
  ashd: 'shld',
};
// Runewords show one base of the slot.
const EXAMPLES = {
  helm: 'Mask',
  tors: 'Mage Plate',
  shld: 'Monarch',
  pala: 'Sacred Targe',
  ashd: 'Sacred Targe',
  pole: 'Thresher',
  staf: 'Archon Staff',
  knif: 'Bone Knife',
};
const ANY_WEAPON = 'Crystal Sword';

const LEVEL_99 = 99;
const hasMagicFind = (lines) => LOOT.magicFindOf(lines, LEVEL_99)[1] > 0;
const typesOf = (code) => AFFIX_BASES.find((b) => b.code === code)?.is || [];
const slotOfRuneword = ([type]) => PROTECTION[type] || 'weap';

const item = (i, kind, color) => ({
  id: `${kind}:${i.name}`,
  name: i.name,
  color,
  art: i.art,
  lines: i.stats,
  is: typesOf(i.code),
});

const uniques = () =>
  D2.uniques.filter((u) => hasMagicFind(u.stats)).map((u) => item(u, 'u', 'unique'));

/** All items of the sets that have Magic Find, also those that only count towards a bonus. */
const setItems = () =>
  D2.sets
    .filter(
      (s) => LOOT.setBonuses(s, LEVEL_99).length || s.items.some((i) => hasMagicFind(i.stats)),
    )
    .flatMap((s) => s.items.map((i) => item(i, 's', 'set')));

const runewords = () =>
  D2.runewords.flatMap((w) =>
    w.variants
      .filter((v) => hasMagicFind(v.stats))
      .map((v) => {
        const slot = slotOfRuneword(v.types);
        return {
          id: `w:${w.name}`,
          name: w.name,
          color: 'runeword',
          art: itemArt(EXAMPLES[v.types[0]] || ANY_WEAPON),
          lines: v.stats,
          is: [slot],
        };
      }),
  );

const best = (gear) => LOOT.magicFindOf(gear.lines, LEVEL_99)[1];
let all;
/** The gear for an item type, the most Magic Find first. */
export function gearFor(type) {
  all ??= [...uniques(), ...setItems(), ...runewords()].toSorted(
    (a, b) => best(b) - best(a) || a.name.localeCompare(b.name),
  );
  return all.filter((gear) => gear.is.includes(type));
}
