/*
 * Affix and defense rules for generated items, from the item generation spec in blizzhackers/d2data (MIT):
 * item-drop-spec.md sections 11.5 to 11.7 (affix choice) and 11.9, 12.1 (defense, ethereal).
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.ITEMS = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  // ---- affixes ----------------------------------------------------------------

  function affixLevel(base, ilvl) {
    const i = Math.min(99, Math.max(ilvl, base.qlvl));
    const half = Math.floor(base.qlvl / 2);
    const plain = i < 99 - half ? i - half : 2 * i - 99;
    return Math.min(99, Math.max(1, base.magic ? i + base.magic : plain));
  }

  /** Crafting averages your level and the ingredient's item level, each half rounded down. */
  const craftedLevel = (clvl, ilvl) => Math.floor(clvl / 2) + Math.floor(ilvl / 2);

  /** Can this affix ever appear on this base in this quality, at any item level? */
  function fits(affix, base, quality) {
    if (quality !== 'magic' && !affix.rare) return false;
    if (affix.not.some((t) => base.is.includes(t)) || !affix.on.some((t) => base.is.includes(t)))
      return false;
    if (affix.cls && base.cls && affix.cls !== base.cls) return false;
    return !(affix.sockets && !base.sockets);
  }

  const inRange = (affix, alvl) => affix.level <= alvl && (!affix.max || alvl <= affix.max);

  /** The values an affix rolls, as [lowest, highest], or null when its text has more than one number. */
  function rollRange(affix) {
    const numbers = affix.text.match(/\[\d+-\d+\]|\d+/g) || [];
    if (numbers.length !== 1) return null;
    const [low, high = low] = numbers[0].match(/\d+/g).map(Number);
    return [low, high];
  }

  /** One name for the affixes of which an item has at most one. Both tables number their groups. */
  const groupKey = (affix) => affix.id[0] + affix.group;

  /** Lowest item level that gives this affix on this base, or null when its level window can never be met. */
  function lowestItemLevel(affix, base) {
    for (let i = 1; i <= 99; i++) if (inRange(affix, affixLevel(base, i))) return i;
    return null;
  }

  /** The highest tier of a named affix that an item of this quality on this base can get. */
  function bestAffix(affixes, name, base, quality = 'magic') {
    return affixes
      .filter((a) => a.name === name && fits(a, base, quality) && lowestItemLevel(a, base))
      .toSorted((a, b) => b.level - a.level)[0];
  }

  /**
   * The item levels at which Larzuk gives a white base exactly this many sockets, as [from, to],
   * or null when he never does.
   */
  function larzukLevels(base, count) {
    const bands = [
      [1, 25],
      [26, 40],
      [41, 99],
    ].filter(([, to], i) => base.sockets[i] === count && to >= base.qlvl);
    return bands.length ? [Math.max(bands[0][0], base.qlvl), bands.at(-1)[1]] : null;
  }

  /** How much of a Magic Find value counts for a quality with this limit, in percent. */
  const effectiveMagicFind = (value, limit) =>
    value > 10 ? Math.floor((value * limit) / (value + limit)) : value;

  /** Bases with a magic level (circlets, wands, staves, orbs) favor high-level affixes. */
  const weight = (affix, base) => affix.freq * (base.magic ? affix.level : 1);

  // How many affixes an item gets, as [count, probability].
  const RARE = [
    [3, 1 / 8],
    [4, 2 / 8],
    [5, 3 / 8],
    [6, 2 / 8],
  ];
  const JEWEL = [
    [3, 0.5],
    [4, 0.5],
  ];
  function craftedCounts(ilvl) {
    if (ilvl >= 71) return [[4, 1]];
    if (ilvl >= 51)
      return [
        [4, 0.2],
        [3, 0.8],
      ];
    if (ilvl >= 31)
      return [
        [4, 0.2],
        [3, 0.2],
        [2, 0.6],
      ];
    return [
      [4, 0.2],
      [3, 0.2],
      [2, 0.2],
      [1, 0.4],
    ];
  }

  function affixCounts(quality, base, ilvl) {
    if (quality === 'crafted') return craftedCounts(ilvl);
    return base.is.includes('jewl') ? JEWEL : RARE;
  }

  /** Probability of each [prefixes, suffixes] split. A coin picks the side of every slot until a side is full. */
  function splits({ quality, base, ilvl, prefixGroups, suffixGroups }) {
    if (quality === 'magic') {
      if (!prefixGroups || !suffixGroups) return [[prefixGroups ? 1 : 0, suffixGroups ? 1 : 0, 1]];
      return [
        [1, 0, 1 / 4],
        [1, 1, 1 / 4],
        [0, 1, 1 / 2],
      ];
    }
    const maxP = Math.min(3, prefixGroups),
      maxS = Math.min(3, suffixGroups);
    const out = new Map();
    const walk = (left, p, s, odds) => {
      if (!left || (p === maxP && s === maxS)) {
        const k = `${p},${s}`;
        out.set(k, (out.get(k) || 0) + odds);
        return;
      }
      if (p === maxP) return walk(left - 1, p, s + 1, odds);
      if (s === maxS) return walk(left - 1, p + 1, s, odds);
      walk(left - 1, p + 1, s, odds / 2);
      walk(left - 1, p, s + 1, odds / 2);
    };
    affixCounts(quality, base, ilvl).forEach(([n, odds]) => walk(n, 0, 0, odds));
    return [...out].map(([k, odds]) => [...k.split(',').map(Number), odds]);
  }

  /**
   * Chance that `picks` draws without repeating a group hit every wanted group.
   * groups: [total weight, wanted weight] per affix group. Wanted weight 0 means the group does not matter.
   */
  function hitAll(groups, picks) {
    const used = Array.from({ length: groups.length }, () => false);
    const walk = (left, wanted, total) => {
      if (!left) return wanted ? 0 : 1;
      if (wanted > left) return 0;
      if (!wanted) return 1;
      let sum = 0;
      for (let i = 0; i < groups.length; i++) {
        const [all, want] = groups[i];
        if (used[i] || (!want && wanted === left)) continue;
        used[i] = true;
        sum += ((want || all) / total) * walk(left - 1, wanted - (want ? 1 : 0), total - all);
        used[i] = false;
      }
      return sum;
    };
    return walk(
      picks,
      groups.filter((g) => g[1]).length,
      groups.reduce((n, g) => n + g[0], 0),
    );
  }

  /** How often an affix rolls at least the wanted value. Every value of its range is equally likely. */
  function shareAtLeast(affix, least) {
    const range = rollRange(affix);
    if (!range || !least) return 1;
    const [low, high] = range;
    return Math.max(0, high - Math.max(low, least) + 1) / (high - low + 1);
  }

  function grouped(pool, base, { chosen, least }) {
    const groups = new Map();
    for (const a of pool) {
      const g = groups.get(a.group) || [0, 0];
      g[0] += weight(a, base);
      if (chosen.has(a.id)) g[1] += weight(a, base) * shareAtLeast(a, least[groupKey(a)]);
      groups.set(a.group, g);
    }
    return [...groups.values()];
  }

  /**
   * Chance that one item of this quality has every chosen affix. Several choices in one group count as "any of these".
   * least: { group key: lowest value that counts }, for the affixes with a single range.
   * The game gives the last eligible row one extra point of weight; that is left out, and is far below 1%.
   */
  function chance({ base, quality, ilvl, prefixes, suffixes, chosen, least = {} }) {
    const alvl = affixLevel(base, ilvl);
    const open = (list) =>
      grouped(
        list.filter((a) => fits(a, base, quality) && inRange(a, alvl)),
        base,
        { chosen, least },
      );
    const p = open(prefixes),
      s = open(suffixes);
    const wanted = [...prefixes, ...suffixes].filter((a) => chosen.has(a.id)).map(groupKey);
    // A wanted value that no chosen affix can reach.
    if ([...p, ...s].filter(([, want]) => want).length < new Set(wanted).size) return 0;
    const memo = { p: {}, s: {} };
    const side = (key, groups, n) => (memo[key][n] ??= hitAll(groups, n));
    return splits({ quality, base, ilvl, prefixGroups: p.length, suffixGroups: s.length }).reduce(
      (sum, [np, ns, c]) => sum + c * side('p', p, np) * side('s', s, ns),
      0,
    );
  }

  // ---- staff mods -------------------------------------------------------------

  // The chance of 1, 2 and 3 skills, and of at least +1, +2 and +3.
  const STAFF_COUNTS = [
    [1, 0.4],
    [2, 0.2],
    [3, 0.09],
  ];
  const STAFF_LEVELS = [1, 0.4, 0.1];
  const SKILLS_PER_TIER = 5;
  const STAFF_TRIES = 6;

  /** The skill tiers an item level can give, as [tier, chance]. Tier 1 is the first five skills. */
  function staffTiers(ilvl) {
    const middle = [12, 19, 25, 37].filter((level) => ilvl >= level).length + 1;
    return [
      [middle + 1, 0.19],
      [middle, 0.5],
      [Math.max(1, middle - 1), 0.2],
      [Math.max(1, middle - 2), 0.11],
    ];
  }

  /**
   * The chance of each skill in one draw, as [skill, chance, counted]. The game draws again up to six
   * times when a skill does not fit the item or is on it. Then it takes the last one anyway, and does
   * not remember it.
   */
  function staffDraw(fitting, tiers, used) {
    return tiers.flatMap(([tier, odds]) => {
      const first = (tier - 1) * SKILLS_PER_TIER;
      const five = Array.from({ length: SKILLS_PER_TIER }, (_, i) => first + i);
      const good = five.filter((skill) => fitting[skill] && !used.includes(skill));
      const allBad = (1 - good.length / SKILLS_PER_TIER) ** STAFF_TRIES;
      return five.map((skill) =>
        good.includes(skill)
          ? [skill, (odds * (1 - allBad)) / good.length, true]
          : [skill, (odds * allBad) / (SKILLS_PER_TIER - good.length), false],
      );
    });
  }

  /**
   * Chance that an item has every wanted staff mod.
   * fitting: for each skill of the class, in the game's order, whether it can be on this kind of item.
   * wanted: [[skill, lowest bonus]], with each skill once.
   */
  function staffChance({ fitting, ilvl, wanted }) {
    const tiers = staffTiers(ilvl);
    const memo = new Map();
    const walk = (left, used, have) => {
      if (!left) return have.every(Boolean) ? 1 : 0;
      const key = `${left}|${used.toSorted((a, b) => a - b)}|${have}`;
      if (memo.has(key)) return memo.get(key);
      let sum = 0;
      for (const [skill, odds, counted] of staffDraw(fitting, tiers, used)) {
        if (!odds) continue;
        const after = counted ? [...used, skill] : used;
        const i = wanted.findIndex(([w]) => w === skill);
        if (i < 0) {
          sum += odds * walk(left - 1, after, have);
          continue;
        }
        const enough = STAFF_LEVELS[wanted[i][1] - 1];
        sum += odds * enough * walk(left - 1, after, have.with(i, true));
        sum += odds * (1 - enough) * walk(left - 1, after, have.with(i, false));
      }
      memo.set(key, sum);
      return sum;
    };
    return STAFF_COUNTS.reduce(
      (sum, [count, odds]) =>
        sum +
        odds *
          walk(
            count,
            [],
            wanted.map(() => false),
          ),
      0,
    );
  }

  function requiredLevel(base, quality, chosen) {
    const level = Math.max(base.level || 0, ...chosen.map((a) => a.req));
    return Math.min(98, quality === 'crafted' ? level + 10 + 3 * chosen.length : level);
  }

  // ---- rare ring points ---------------------------------------------------------------

  /**
   * Community point score of a rare ring. values: { key: number } as the item shows them.
   * The game adds All Resistances into each single resist, so split them again before scoring.
   * rule "original": the point table that players have shared since Diablo 2, leech does not count.
   * rule "thirds": 66% of the best roll is 1 point, 33% is half, leech does not count (diablo2.io guide).
   * rule "traderie": the thresholds in the data, and life plus mana leech together count.
   */
  function ringThresholds(stat, rule) {
    if (stat.one === undefined || rule === 'traderie') return stat;
    if (rule === 'original') return { one: stat.original[0], half: stat.original[1] };
    return { one: Math.ceil(0.66 * stat.max - 1e-9), half: Math.ceil(0.33 * stat.max - 1e-9) };
  }

  /** The rolls behind what the ring shows, with All Resistances taken out of the single ones. */
  function ringRolls(values, stats) {
    const rolls = {};
    for (const s of stats) rolls[s.key] = Math.max(0, Number(values[s.key]) || 0);
    const singles = stats.filter((s) => s.single);
    const shared = Math.min(...singles.map((s) => rolls[s.key]));
    for (const s of singles) {
      const tooHigh = rolls[s.key] > s.max;
      rolls[s.key] -= shared || (tooHigh ? Math.min(rolls.all, rolls[s.key]) : 0);
    }
    rolls.all += shared;
    return rolls;
  }

  function ringPoints(stat, value, rule) {
    const { one, half } = ringThresholds(stat, rule);
    if (one === undefined || value < half) return 0;
    return value >= one ? 1 : 0.5;
  }

  /** Points for life and mana steal together, which only one rule counts. */
  function leechPoints({ ll, ml }, rule) {
    if (rule !== 'traderie' || !ll || !ml) return 0;
    return ll >= 6 && ml >= 6 ? 1 : 0.5;
  }

  function ringScore(values, stats, { rule = 'original', skipPoison = false } = {}) {
    const rolls = ringRolls(values, stats);
    const lines = stats
      .filter((s) => rolls[s.key])
      .map((s) => ({
        ...s,
        value: rolls[s.key],
        points: skipPoison && s.key === 'poison' ? 0 : ringPoints(s, rolls[s.key], rule),
        over: rolls[s.key] > s.max + (s.extra || 0),
      }));
    const leech = leechPoints(rolls, rule);
    const count = (side) => lines.filter((l) => l.side === side).length;
    // Attack Rating above the best prefix comes from a suffix that adds a little more.
    const helped = lines.filter((l) => l.extra && l.value > l.max).length;
    return {
      lines,
      leech,
      total: lines.reduce((n, l) => n + l.points, leech),
      prefixes: count('prefix'),
      suffixes: count('suffix') + helped,
    };
  }

  const MOST_PER_SIDE = 3;
  const tooMany = (score) => score.prefixes > MOST_PER_SIDE || score.suffixes > MOST_PER_SIDE;

  /** Could a rare ring have exactly these stats? */
  const ringIsPossible = (score) => !tooMany(score) && !score.lines.some((l) => l.over);

  /** The empty stats that cannot be added, because their side of the ring is full. */
  function ringFullStats(values, stats) {
    const score = ringScore(values, stats);
    const best = Math.max(...stats.filter((s) => s.key === 'all').map((s) => s.max));
    const emptySingles = stats.filter((s) => s.single && !values[s.key]).map((s) => s.key);
    // All Resistances shows as four equal single ones, but it is one prefix.
    const sharesResistances = Array.from({ length: best }, (_, i) => i + 1).some(
      (x) =>
        ringScore({ ...values, ...Object.fromEntries(emptySingles.map((k) => [k, x])) }, stats)
          .prefixes <= MOST_PER_SIDE,
    );
    const isOpen = (s) =>
      s.side === 'suffix'
        ? score.suffixes < MOST_PER_SIDE
        : score.prefixes < MOST_PER_SIDE || (s.single && sharesResistances);
    return stats.filter((s) => !values[s.key] && !isOpen(s)).map((s) => s.key);
  }

  /** The affix tier behind each scored line, and all tiers at least as good. */
  function ringAffixes(lines, prefixes, suffixes, base) {
    const range = (text) => {
      const m = text.match(/(\d+)(?:-(\d+)\])?/);
      return [Number(m[1]), Number(m[2] || m[1])];
    };
    return lines.map((l) => {
      const tiers = (l.side === 'prefix' ? prefixes : suffixes)
        .filter(
          (a) => fits(a, base, 'rare') && new RegExp(l.affix).test(a.text) && !a.text.includes(','),
        )
        .map((a) => ({ a, range: range(a.text) }));
      const own = tiers
        .filter((t) => t.range[0] <= l.value && l.value <= t.range[1])
        .toSorted((x, y) => x.a.req - y.a.req)[0];
      return (
        own && {
          req: own.a.req,
          better: tiers.filter((t) => t.range[1] >= own.range[1]).map((t) => t.a.id),
        }
      );
    });
  }

  // ---- defense --------------------------------------------------------------------

  /**
   * Defense range of one armor base.
   * item: { ed: [lo, hi], flat: [lo, hi], perLevel: [lo, hi] in eighths }. An enhanced defense roll on a unique, set,
   * magic or rare item (raised) starts from maximum base defense + 1. A runeword or an upgraded item keeps a normal roll.
   */
  function defense(base, item, { raised, ethereal, clvl }) {
    const start = raised ? [base.def[1] + 1, base.def[1] + 1] : base.def;
    return [0, 1].map((i) => {
      const body = ethereal ? Math.floor((start[i] * 3) / 2) : start[i];
      return (
        Math.floor((body * (100 + item.ed[i])) / 100) +
        item.flat[i] +
        Math.floor((item.perLevel[i] * clvl) / 8)
      );
    });
  }

  return {
    affixLevel,
    craftedLevel,
    groupKey,
    rollRange,
    staffChance,
    fits,
    inRange,
    lowestItemLevel,
    bestAffix,
    larzukLevels,
    effectiveMagicFind,
    weight,
    splits,
    hitAll,
    chance,
    requiredLevel,
    ringThresholds,
    ringScore,
    ringIsPossible,
    ringFullStats,
    ringAffixes,
    defense,
  };
});
