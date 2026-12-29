// Combat mechanics: the curated rules, Open Wounds by level, and steal by boss.

import { esc, main, num } from '../dom.js';
import { numberCell, row, table, textTable, withPicture } from '../html.js';

const WOUND_LEVELS = [30, 45, 60, 75, 90, 99];
// Open Wounds against normal monsters, champions and uniques, players, and players at range.
const WOUND_DIVISORS = [1, 2, 4, 8];
const HELL = 2;
// The bosses of the events, which exist in Hell only, are at this level.
const EVENT_LEVEL = 110;

const ruleSection = ({ title, text, head, rows }) =>
  `<h2>${esc(title)}</h2>${text ? `<p>${esc(text)}</p>` : ''}${rows.length ? textTable(rows, head) : ''}`;

const woundRow = (level) => {
  const life = COMBAT.openWounds(level);
  return row([
    numberCell(level),
    ...WOUND_DIVISORS.map((part) => numberCell(num(Math.floor(life / part)))),
  ]);
};

/** The difficulties divide steal by 1, 2 and 3, on top of what the boss itself allows. */
const stealShare = (boss, difficulty) => {
  if (difficulty < HELL && boss.level[HELL] >= EVENT_LEVEL) return '-';
  const share = boss.drain[difficulty] / (difficulty + 1);
  return share ? `${Math.round(share)}%` : 'None';
};

const stealRow = (boss) =>
  row([
    withPicture(D2.itemArt[boss.name], esc(boss.name)),
    ...[0, 1, HELL].map((d) => numberCell(stealShare(boss, d))),
  ]);

export function mechanicsPage() {
  main.innerHTML = `<h1>Combat mechanics</h1><p>What happens between your swing and their life bar. For your own numbers, use the calculators for <a href="#hit">chance to hit</a>, <a href="#block">block</a> and <a href="#ias">attack speed</a>.</p>
    ${D2.mechanics.map(ruleSection).join('')}
    <h2>Open Wounds</h2><p>Life lost over 8 seconds, by your level. No resistance or reduction lowers it. A new wound restarts the 8 seconds and does not stack.</p>${table(['Your level', 'Monsters', 'Champions and uniques', 'Players', 'Players, ranged'], WOUND_LEVELS.map(woundRow))}
    <h2>Steal from bosses</h2><p>How much of your life and mana steal % works on each boss, with the difficulty cut included.</p>${table(['Boss', 'Normal', 'Nightmare', 'Hell'], D2.bosses.map(stealRow))}
    <p class="dim">Percentages and penalties are from the patch 3.4 game tables. The rest follows the decompiled original game, which Resurrected builds on. Patch 2.4 also added diminishing returns to hit recovery between players, and Blizzard published no figures for them, so the interrupt table may not hold in PvP.</p>`;
}
