// Where items come from: level 85 areas, vendors and gambling.

import { esc, main } from '../dom.js';
import {
  immune,
  itemArt,
  numberCell,
  row,
  section,
  table,
  textTable,
  withPicture,
} from '../html.js';

export function farmingPage() {
  main.innerHTML = `<h1>Item farming</h1><p>In Hell these areas have level 85 or more and can drop every item. Packs are champions, uniques and super uniques, on average. Pick one whose immunities your build can handle, or <a href="#acts">filter all areas</a>. See also <a href="#runefarming">Rune farming</a> and <a href="#drops">Magic Find and drops</a>.</p>${table(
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
  )}`;
}

const shoppingRow = (x) =>
  row([
    withPicture(itemArt(x.picture), esc(x.item)),
    numberCell(x.ilvl),
    numberCell(x.level),
    esc(x.where || '-'),
  ]);

const SHOPPING_HEAD = ['Item', 'Item level', 'Your level', 'Where'];
const GAMBLE = 'Gamble';

function shoppingTables() {
  const groups = Object.groupBy(
    D2.shopping.filter((x) => x.group !== GAMBLE),
    (x) => x.group,
  );
  return Object.entries(groups)
    .map(([group, items]) => section(group, table(SHOPPING_HEAD, items.map(shoppingRow))))
    .join('');
}

export function vendorsPage() {
  main.innerHTML = `<h1>Vendor shopping</h1><p>Items worth looking for. Leave town and come back to refresh the stock. The pictures show an example of the item.</p>${shoppingTables()}
    ${section('Vendor item level', '<p>The level of the items a vendor sells limits their affixes and sockets.</p>' + textTable(D2.vendorLevels, ['Vendor', 'Highest item level']))}`;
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
    table(
      ['Item', 'Look for', 'Item level', 'Your level'],
      D2.shopping
        .filter((x) => x.group === GAMBLE)
        .map((x) =>
          row([
            withPicture(itemArt(x.picture), esc(x.item)),
            esc(x.want),
            numberCell(x.ilvl),
            numberCell(x.level),
          ]),
        ),
    ) + '<p>See the <a href="#affixes">affix calculator</a> for what a base can roll.</p>',
  )}</div>`;
}
