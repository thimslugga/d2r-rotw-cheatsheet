/*
 * Experience for a kill, from the decompiled original game: ThePhrozenKeep/D2MOO, SUnitDmg.cpp
 * SUNITDMG_ComputeExperienceGain, Monster.cpp and MonsterUnique.cpp. Terror zones are newer. Their
 * rules come from desecratedzones.json and from Pavke's experience calculator.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.XP = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const MOST_PER_KILL = 8388607;
  const MOST_LEVEL = 99;
  // Out of 256, for monsters 0 to 10 or more levels below you, and above you.
  const BELOW = [256, 256, 256, 256, 256, 256, 207, 159, 110, 61, 13];
  const ABOVE = [256, 256, 256, 256, 256, 256, 225, 174, 92, 38, 5];
  // From this level on, a higher monster gives your level / its level.
  const RATIO_FROM = 25;
  // Normal, champion, unique or minion, act boss. levels: how far above the area it counts.
  const KINDS = [
    { levels: 0, times: 1 },
    { levels: 2, times: 3 },
    { levels: 3, times: 5 },
    { levels: 0, times: 1, terrorLevels: 3 },
  ];

  /** value x factor / divisor in whole numbers. The game divides large values first. */
  const portion = (value, factor, divisor) =>
    value > 1048576 && divisor <= Math.floor(value / 16)
      ? Math.floor(value / divisor) * factor
      : Math.floor((value * factor) / divisor);

  /** The share of the experience you keep for the difference in level, as [factor, divisor]. */
  function levelShare(you, monster) {
    const last = BELOW.length - 1;
    if (monster <= you) return [BELOW[Math.min(you - monster, last)], 256];
    if (you < RATIO_FROM) return [ABOVE[Math.min(monster - you, last)], 256];
    return [you, monster];
  }

  /** The level a monster grows its experience with, and the level that counts against yours. */
  function monsterLevels(base, kind, { level, terror }) {
    const { levels, terrorLevels = levels } = KINDS[kind];
    if (!terror) return [base, base + levels];
    const raised = Math.max(base, Math.min(terror.cap, level + terror.boost));
    return [raised, Math.max(raised, Math.min(MOST_LEVEL, raised + terrorLevels))];
  }

  /** What is left after the two penalties for your level, plus the bonus of your gear. */
  function gain(value, monster, { level, rate, bonus }) {
    let left = Math.min(MOST_PER_KILL, value);
    const [factor, divisor] = levelShare(level, monster);
    if (factor !== divisor) left = portion(left, factor, divisor);
    const most = Math.floor(2147483647 / 2 ** (10 + (rate >> 10)));
    left = left <= most ? Math.floor((left * rate) / 1024) : Math.floor(left / 1024) * rate;
    return left + portion(left, bonus, 100);
  }

  /**
   * Experience for one kill.
   * monster: [experience in monstats, level without the bonus of its kind, kind]
   * you: { level, rate, players, party, bonus, terror }. rate is the penalty of your level in 1024ths.
   * party counts you and the members near you, all at your level. terror is null or
   * { boost, cap, percent }.
   * scale: percentages by monster level, from monlvl.
   */
  function perKill([worth, base, kind], you, scale) {
    if (you.level >= MOST_LEVEL) return 0;
    const [grown, counted] = monsterLevels(base, kind, you);
    const own = you.terror ? portion(worth, 100 + you.terror.percent, 100) : worth;
    let value = portion(scale[grown], own, 100);
    value += portion(value, 50 * (you.players - 1), 100);
    value *= KINDS[kind].times;
    value += Math.floor((89 * value * (you.party - 1)) / 256);
    return gain(Math.floor(value / you.party), counted, you);
  }

  /** Average experience for every monster of an area. monsters: [...monster, how many]. */
  const perClear = (monsters, you, scale) =>
    monsters.reduce((sum, [worth, base, kind, count]) => {
      return sum + count * perKill([worth, base, kind], you, scale);
    }, 0);

  return { levelShare, perClear, perKill };
});
