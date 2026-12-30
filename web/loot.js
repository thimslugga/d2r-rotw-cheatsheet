/*
 * Magic Find and drop odds, from the item generation spec in blizzhackers/d2data (MIT):
 * item-drop-spec.md sections 9.2 (Magic Find), 9.3 (the quality roll), 11.3 and 11.4 (which unique or set item).
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./items.js'));
  else root.LOOT = factory(root.ITEMS);
})(typeof self !== 'undefined' ? self : this, function (ITEMS) {
  'use strict';

  // How far Magic Find can raise each quality, in percent. Magic items have no limit.
  const LIMITS = { unique: 250, set: 500, rare: 600 };
  const MOST_LEVELS = 99;

  // ---- Magic Find on gear -------------------------------------------------------------

  const LINE =
    /\[?(\d+)(?:-(\d+))?\]?% Better Chance of Getting Magic Items( \(Based on Character Level\))?/;

  /** Magic Find of one stat line as [worst, best], or null when it has none. */
  function lineMagicFind(line, clvl) {
    const found = line.match(LINE);
    if (!found) return null;
    const low = Number(found[1]);
    const high = Number(found[2] ?? found[1]);
    if (!found[3]) return [low, high];
    // The game keeps the gain per level in eighths. The page shows it for levels 1 to 99.
    const perLevel = Math.round((high / MOST_LEVELS) * 8) / 8;
    const now = Math.floor(perLevel * clvl);
    return [now, now];
  }

  const add = (a, b) => [a[0] + b[0], a[1] + b[1]];

  const magicFindOf = (lines, clvl) =>
    lines
      .map((line) => lineMagicFind(line, clvl))
      .filter(Boolean)
      .reduce(add, [0, 0]);

  const piecesNeeded = (label) => Number.parseInt(label, 10);

  /** The set bonuses with Magic Find as { item, pieces, amount }. item is missing for the whole set. */
  function setBonuses(set, clvl) {
    const own = set.items.flatMap((item) =>
      item.partial.map(([label, lines]) => ({
        item: item.name,
        pieces: piecesNeeded(label),
        amount: magicFindOf(lines, clvl),
      })),
    );
    const shared = set.partial.map(([label, lines]) => ({
      pieces: piecesNeeded(label),
      amount: magicFindOf(lines, clvl),
    }));
    const full = { pieces: set.items.length, amount: magicFindOf(set.full, clvl) };
    return [...own, ...shared, full].filter((bonus) => bonus.amount[1]);
  }

  /** The bonuses that count for the set items worn, by name. Two of the same ring are one piece. */
  function activeBonuses(sets, worn, clvl) {
    return sets.flatMap((set) => {
      const pieces = set.items.filter((item) => worn.includes(item.name)).length;
      return setBonuses(set, clvl)
        .filter((bonus) => pieces >= bonus.pieces && (!bonus.item || worn.includes(bonus.item)))
        .map((bonus) => ({ ...bonus, set: set.name }));
    });
  }

  // ---- what Magic Find does -------------------------------------------------------------

  const effective = (value, quality) =>
    quality === 'magic' ? value : ITEMS.effectiveMagicFind(value, LIMITS[quality]);

  /** The least Magic Find with at least this much effect, or null when no amount is enough. */
  function neededFor(wanted, quality) {
    if (quality === 'magic') return wanted;
    const limit = LIMITS[quality];
    if (wanted >= limit) return null;
    let value = Math.max(0, Math.floor((wanted * limit) / (limit - wanted)) - 1);
    while (effective(value, quality) < wanted) value++;
    while (value && effective(value - 1, quality) >= wanted) value--;
    return value;
  }

  // ---- drop odds ----------------------------------------------------------------------------

  /** Chance that one quality test passes. ratio: [ratio, divisor, least]. */
  function passes(ratio, modifier, magicFind, levels) {
    const [start, divisor, least] = ratio;
    const base = start - Math.trunc(levels / divisor);
    const raised = Math.max(least, Math.trunc((12800 * base) / (100 + magicFind)));
    const outOf = raised - Math.trunc((raised * modifier) / 1024);
    return outOf < 128 ? 1 : 128 / outOf;
  }

  /** Chance that a dropped base becomes a unique, or a set item. A set item needs the unique test to fail. */
  function qualityChance(quality, { ratios, level, ilvl, modifiers, magicFind }) {
    const test = (name, modifier) =>
      passes(ratios[name], modifier, effective(magicFind, name), ilvl - level);
    const unique = test('unique', modifiers[0]);
    return quality === 'unique' ? unique : (1 - unique) * test('set', modifiers[1]);
  }

  /** The part of the uniques, or set items, of one base that is this item at an item level. */
  function share(item, rivals, ilvl) {
    if (!item.weight || item.qlvl > ilvl) return 0;
    const total = rivals
      .filter((r) => r.code === item.code && r.qlvl <= ilvl)
      .reduce((sum, r) => sum + r.weight, 0);
    return item.weight / total;
  }

  /**
   * How many of an item one kill drops on average.
   * odds: { ratios, bases } from the page data. source: one of its sources. players: 1 to 4, after halving.
   */
  function perKill({ item, quality, rivals }, source, odds, { magicFind, players }) {
    const part = share(item, rivals, source.level);
    if (!part) return 0;
    const [level, isClassItem] = odds.bases[item.code];
    const ratios = odds.ratios[isClassItem ? 'class' : 'other'];
    return source.drops
      .filter(([code]) => code === item.code)
      .reduce((sum, [, unique, set, counts]) => {
        const roll = { ratios, level, ilvl: source.level, modifiers: [unique, set], magicFind };
        return sum + counts[players - 1] * part * qualityChance(quality, roll);
      }, 0);
  }

  /** /players 1 to 8, when nobody shares your party, as the number the game uses. */
  const effectivePlayers = (players) => 1 + Math.floor((players - 1) / 2);

  return {
    LIMITS,
    lineMagicFind,
    magicFindOf,
    setBonuses,
    activeBonuses,
    effective,
    neededFor,
    passes,
    qualityChance,
    share,
    perKill,
    effectivePlayers,
  };
});
