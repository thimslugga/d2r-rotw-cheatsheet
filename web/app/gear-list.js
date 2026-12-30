// Every item a character can wear, in one form: uniques, set items and runewords.

import { AFFIX_BASES } from './affix-bases.js';
import { itemArt } from './html.js';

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
  miss: 'Great Bow',
  axe: 'Berserker Axe',
};
const ANY_WEAPON = 'Crystal Sword';

const typesOf = (code) => AFFIX_BASES.find((b) => b.code === code)?.is || [];

const item = (i, kind, color) => ({
  id: `${kind}:${i.name}`,
  name: i.name,
  color,
  art: i.art,
  lines: i.stats,
  is: typesOf(i.code),
});

export const uniqueGear = () => D2.uniques.map((u) => item(u, 'u', 'unique'));
export const setGear = (sets) => sets.flatMap((s) => s.items.map((i) => item(i, 's', 'set')));

/** One entry per kind of base, because a runeword can differ between them. */
export const runewordGear = () =>
  D2.runewords.flatMap((w) =>
    w.variants.map((v) => ({
      id: `w:${w.name}`,
      name: w.name,
      color: 'runeword',
      art: itemArt(EXAMPLES[v.types[0]] || ANY_WEAPON),
      lines: v.stats,
      is: [PROTECTION[v.types[0]] || 'weap'],
    })),
  );
