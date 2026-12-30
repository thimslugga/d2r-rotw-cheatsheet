// Where runes come from.

import { esc, main } from '../dom.js';
import { immune, itemArt, numberCell, row, rune, section, table, withPicture } from '../html.js';

const RUNE_AREAS = 12;

/** The areas that give the most high runes for one full clear. */
function runeAreas() {
  const best = D2.areas
    .filter((a) => D2.population[a.id]?.clears)
    .toSorted((a, b) => D2.population[a.id].clears - D2.population[b.id].clears)
    .slice(0, RUNE_AREAS);
  return `<h2>High runes</h2><p>The clears column says how often you must empty the area in Hell for one rune from Vex to Zod, on average. It is for one player, without a terror zone, and leaves out chests and how fast you are. Magic Find makes no difference. Travincal needs too many clears for this list, but its council is quick to kill and drops high runes about ten times as often as a common monster. Offline, the super chests in Lower Kurast are a good source too.</p>${table(
    ['Act', 'Area', 'Clears per high rune', 'Monsters', 'Immune monsters in Hell'],
    best.map((a) =>
      row([
        numberCell(a.act),
        `<td class="nw name">${esc(a.name)}</td>`,
        numberCell(D2.population[a.id].clears),
        numberCell(D2.population[a.id].monsters),
        immune(a.immune),
      ]),
    ),
  )}`;
}

/** The runes of a range such as "El to Amn". */
function runesBetween(range) {
  const [first, last] = range
    .split(' to ')
    .map((name) => D2.runes.findIndex((r) => r.name === name));
  return D2.runes.slice(first, last + 1);
}

const runeList = (runes) => runes.map((r) => rune(r.name)).join(' ');

const countessRunes = () =>
  Object.entries(
    Object.groupBy(
      D2.runes.filter((r) => r.countess),
      (r) => r.countess,
    ),
  );

export function runeFarmingPage() {
  main.innerHTML = `<h1>Rune farming</h1><div class="cols two">
    ${section(
      'Hellforge',
      `<p>One reward per character and difficulty. Every rune in the row is equally likely.</p>${table(
        ['Difficulty', 'One of these runes'],
        D2.farming.hellforge.map(([d, range]) => row([d, runeList(runesBetween(range))])),
      )}`,
    )}
    ${section(
      'Countess',
      `${withPicture(itemArt('The Countess'), '<p>She waits in Act 1 under the Forgotten Tower and rolls extra runes up to these. Offline, use /players 1. In Hell she also drops the <a href="#keys">Key of Terror</a>.</p>')}${table(
        ['Difficulty', 'Adds these runes'],
        countessRunes().map(([d, list]) => row([d, runeList(list)])),
      )}`,
    )}</div>
    ${runeAreas()}`;
}
