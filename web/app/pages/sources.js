// Where items come from: farming, vendors and gambling.

import { esc, main } from '../dom.js';
import { immune, numberCell, row, rune, section, table, textTable } from '../html.js';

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
    )}
    ${section('Bases for Spirit', `<p>${esc(D2.leveling.swordBases)}</p>`)}</div>
    <h2>Level 85+ areas</h2><p>In Hell these can drop every item. Pick one whose immunities your build can handle, or <a href="#acts">filter all areas</a>.</p>${table(
      ['Act', 'Area', 'Immune monsters in Hell'],
      D2.areas
        .filter((a) => a.levels?.[2] >= 85)
        .map((a) =>
          row([numberCell(a.act), `<td class="nw name">${esc(a.name)}</td>`, immune(a.immune)]),
        ),
    )}`;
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
