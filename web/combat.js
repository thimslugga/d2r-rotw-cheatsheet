/*
 * Hit chance and Open Wounds, following the decompiled game in ThePhrozenKeep/D2MOO (MIT):
 * SUNITDMG_IsHitSuccessful, SUNITDMG_ApplyBlockOrDodge and SKILLITEM_EventFunc15_OpenWounds.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.COMBAT = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const MIN = 5;
  const MAX = 95;
  const MOST_AR = 1_000_000;
  const MOST_BLOCK = 75;

  /**
   * Chance to hit in whole percent.
   * target: { kind: 'normal' | 'unique' | 'boss' | 'player', level, defense, running }
   */
  function hitChance({ level, ar, lessDefense = 0, ignoreDefense = false }, target) {
    if (target.kind === 'player' && target.running) return 100;
    let defense = ignoreDefense && target.kind === 'normal' ? 0 : target.defense;
    const halved = target.kind === 'player' || target.kind === 'boss';
    const less = Math.min(100, halved ? Math.floor(lessDefense / 2) : lessDefense);
    defense -= Math.floor((defense * less) / 100);
    const share = ar + defense ? Math.floor((100 * ar) / (ar + defense)) : 100;
    const chance = Math.floor((2 * level * share) / (level + target.level));
    return Math.min(MAX, Math.max(MIN, chance));
  }

  /** Least Attack Rating that gives this chance, or null when the level gap rules it out. */
  function ratingFor(chance, attacker, target) {
    const enough = (ar) => hitChance({ ...attacker, ar }, target) >= chance;
    if (!enough(MOST_AR)) return null;
    let low = 0,
      high = MOST_AR;
    while (low < high) {
      const middle = Math.floor((low + high) / 2);
      if (enough(middle)) high = middle;
      else low = middle + 1;
    }
    return low;
  }

  /** Chance to block in whole percent. block: the shield's, with class and item bonuses. */
  const shieldBlock = (block, dexterity, level) =>
    Math.max(0, Math.min(MOST_BLOCK, Math.floor((block * (dexterity - 15)) / (2 * level))));

  /** Least Dexterity for the most block. */
  const dexterityForBlock = (block, level) => Math.ceil((2 * MOST_BLOCK * level) / block) + 15;

  /** Block chance that applies: running players keep a third. */
  const blockChance = (block, target) =>
    target.kind === 'player' && target.running ? Math.floor(block / 3) : block;

  /** Life lost to one full Open Wounds (200 frames) by a normal monster. */
  function openWounds(level) {
    const steps = [
      [60, 45],
      [45, 36],
      [30, 27],
      [15, 18],
      [1, 9],
    ];
    let rate = 40,
      l = Math.max(1, level);
    for (const [from, gain] of steps)
      if (l > from) {
        rate += gain * (l - from);
        l = from;
      }
    return Math.floor((200 * rate) / 256);
  }

  return { hitChance, ratingFor, shieldBlock, dexterityForBlock, blockChance, openWounds };
});
