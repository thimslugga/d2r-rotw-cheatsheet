// The named affixes to look for on a base, with the item level they need.

import { AFFIX_BASES } from './affix-bases.js';

/** The base, its affixes, the item level that allows all of them, and the level to wear the result. */
export function affixGoal({ base: name, affixes }, quality) {
  const base = AFFIX_BASES.find((b) => b.name === name);
  const { prefixes, suffixes } = D2.affixes;
  const found = affixes.map((affix) =>
    ITEMS.bestAffix([...prefixes, ...suffixes], affix, base, quality),
  );
  return {
    base,
    affixes: found,
    itemLevel: Math.max(...found.map((a) => ITEMS.lowestItemLevel(a, base))),
    level: ITEMS.requiredLevel(base, quality, found),
  };
}
