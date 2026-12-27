// The runes the player owns, and what their runewords still need.

import { state } from './state.js';

export const owned = (name) => state.runes[name] || 0;

export function setOwned(name, count) {
  state.runes[name] = Math.max(0, count);
}

export const ownsAnyRune = () => Object.values(state.runes).some(Boolean);

/** How many of each rune these runewords take together. */
export function runesFor(runewords) {
  const counts = {};
  for (const name of runewords.flatMap((r) => r.runes)) counts[name] = (counts[name] || 0) + 1;
  return counts;
}

/** Names of the runes the player has too few of for this runeword. */
export const missingRunes = (runeword) =>
  Object.entries(runesFor([runeword]))
    .filter(([name, count]) => owned(name) < count)
    .map(([name]) => name);
