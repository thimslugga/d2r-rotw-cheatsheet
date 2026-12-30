// Bases worth keeping for runewords, and how to get their sockets.

import { esc, main } from '../dom.js';
import { itemArt, numberCell, row, table, withPicture } from '../html.js';
import { hint } from '../tooltips.js';

function baseRow({ base: name, sockets, words, note }) {
  const base = D2.bases.find((b) => b.name === name);
  const levels = ITEMS.larzukLevels(base, sockets);
  const larzuk = levels && (levels[1] === 99 ? `${levels[0]} or higher` : levels.join(' to '));
  // The cube rolls 1 to 6, and every roll above the maximum gives the maximum.
  const rolls = levels ? 7 - sockets : 1;
  return row([
    withPicture(itemArt(name), esc(name)),
    numberCell(sockets),
    words.map((w) => hint('w:' + w, 'runeword', w)).join(', '),
    larzuk || 'never',
    `${rolls} in 6`,
    esc(note),
  ]);
}

export function runewordBasesPage() {
  main.innerHTML = `<h1>Runeword bases</h1><p>Bases worth keeping. White or gray ones, without magic properties. Larzuk gives a base without sockets the most its item level allows. The cube rolls a random number.</p>${table(
    ['Base', 'Sockets', 'For', 'Larzuk: item level', 'Cube chance', 'Notes'],
    D2.runewordBases.map(baseRow),
    true,
  )}<p>${esc(D2.leveling.swordBases)}</p>`;
}
