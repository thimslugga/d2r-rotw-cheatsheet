/*
 * Mana regeneration of players, from the decompiled original game: ThePhrozenKeep/D2MOO,
 * PlrModes.cpp EVENTS_ManaRegen. Mana is counted in 256ths, 25 times a second.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.MANA = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const PARTS = 256;
  const FRAMES = 25;
  // charstats.txt ManaRegen: every class fills its mana in this many seconds.
  const SECONDS = 120;

  /** Mana gained each frame, in 256ths. Both steps round down, and the first one gives at least 1. */
  function perFrame(mana, bonus) {
    if (mana <= 0) return 0;
    const share = Math.max(1, Math.floor((mana * PARTS) / (FRAMES * SECONDS)));
    return Math.floor((share * (100 + bonus)) / 100);
  }

  const perSecond = (mana, bonus) => (perFrame(mana, bonus) * FRAMES) / PARTS;

  /** Seconds from empty to full. */
  const secondsToFill = (mana, bonus) =>
    mana > 0 ? Math.ceil((mana * PARTS) / perFrame(mana, bonus)) / FRAMES : 0;

  /** Regenerate Mana of a skill at a level. skill: [at level 1, more per level]. */
  const skillBonus = ([first, more], level) => (level > 0 ? first + more * (level - 1) : 0);

  return { perFrame, perSecond, secondsToFill, skillBonus };
});
