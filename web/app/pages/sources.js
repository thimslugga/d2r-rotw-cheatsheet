// Where items come from: farming, vendors and gambling.

import { esc, main } from '../dom.js';
import {
  immune,
  itemArt,
  numberCell,
  row,
  rune,
  section,
  table,
  textTable,
  withPicture,
} from '../html.js';
import { hint } from '../tooltips.js';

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

const runewordBases = () =>
  `<h2>Bases to keep for runewords</h2><p>White or gray ones, without magic properties. Larzuk gives a base without sockets the most its item level allows. The cube rolls a random number.</p>${table(
    ['Base', 'Sockets', 'For', 'Larzuk: item level', 'Cube chance', 'Notes'],
    D2.runewordBases.map(baseRow),
    true,
  )}<p>${esc(D2.leveling.swordBases)}</p>`;

export function farmingPage() {
  const best = Object.entries(
    Object.groupBy(
      D2.runes.filter((x) => x.countess),
      (x) => x.countess,
    ),
  );
  main.innerHTML = `<h1>Item farming</h1><div class="cols">
    ${section('Hellforge drops', '<p>One reward per character and difficulty. Every rune in the range is equally likely.</p>' + textTable(D2.farming.hellforge, ['Difficulty', 'Random rune']))}
    ${section(
      'Countess runes',
      `<p>The Countess, in Act 1 under the Forgotten Tower, rolls extra runes up to these. Offline, use /players 1. In Hell she also drops the Key of Terror.</p>${table(
        ['Difficulty', 'Adds these runes'],
        best.map(([d, list]) => row([d, list.map((x) => rune(x.name)).join(' ')])),
      )}`,
    )}</div>
    ${runeAreas()}
    <h2>Level 85+ areas</h2><p>In Hell these can drop every item. Packs are champions, uniques and super uniques, on average. Pick one whose immunities your build can handle, or <a href="#acts">filter all areas</a>.</p>${table(
      ['Act', 'Area', 'Monsters', 'Packs', 'Immune monsters in Hell'],
      D2.areas
        .filter((a) => a.levels?.[2] >= 85)
        .map((a) =>
          row([
            numberCell(a.act),
            `<td class="nw name">${esc(a.name)}</td>`,
            numberCell(D2.population[a.id]?.monsters),
            numberCell(D2.population[a.id]?.packs),
            immune(a.immune),
          ]),
        ),
    )}
    ${runewordBases()}`;
}

export function vendorsPage() {
  main.innerHTML = `<h1>Vendor shopping</h1><h2>Vendor item level</h2><p>The level of the items a vendor sells limits their affixes and sockets.</p>${textTable(D2.vendorLevels, ['Vendor', 'Highest item level'])}<h2>Items worth shopping for</h2><p>Leave town and come back to refresh the stock.</p>${textTable(
    D2.shopping.filter((x) => x[3] !== 'Gamble'),
    ['Item', 'Item level', 'Your level', 'Where'],
  )}`;
}

export function gamblingPage() {
  const g = D2.gamble,
    pct = (n) => `${(n / 1000).toFixed(2)}%`;
  main.innerHTML = `<h1>Gambling</h1><div class="cols">${section(
    'Where to gamble',
    "<p>One vendor in each town. All of them offer the same items and odds. Gheed's Fortune lowers the prices by 10 to 15%.</p>" +
      textTable(D2.farming.gamblers, ['Act', 'Town', 'Vendor']),
  )}${section(
    'Gambling odds',
    '<p>The item level is your level, minus 5 to plus 4.</p>' +
      textTable(
        [
          ['Unique', pct(g.unique)],
          ['Set', pct(g.set)],
          ['Rare', pct(g.rare)],
          ['Magic', pct(100000 - g.unique - g.set - g.rare)],
        ],
        ['Quality', 'Chance'],
      ),
  )}${section(
    'Worth gambling for',
    textTable(
      D2.shopping
        .filter((x) => x[3] === 'Gamble')
        .map((x) => [x[0], x[1], x[2].replace(' (gamble)', '')]),
      ['Item', 'Item level', 'Your level'],
    ) + '<p>See the <a href="#affixes">affix calculator</a> for what a base can roll.</p>',
  )}</div>`;
}
