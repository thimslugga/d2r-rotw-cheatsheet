// Runewords: filters, "can make" from the owned runes, and the shopping list of starred ones.

import { $, esc } from '../dom.js';
import { numberCell, options, row, rune, sameLabels, stats, table, tag } from '../html.js';
import {
  SEARCH_FIELD,
  cardGrid,
  filteredList,
  listShell,
  matches,
  nameFirst,
  onViewChange,
  showsCards,
  viewSwitch,
} from '../lists.js';
import { missingRunes, owned, ownsAnyRune, runesFor } from '../rune-stash.js';
import { state, toggle } from '../state.js';
import { basesLink, wordTip } from '../tooltips.js';

const SORTS = {
  name: (a, b) => a.name.localeCompare(b.name),
  level: (a, b) => a.level - b.level,
  sockets: (a, b) => a.runes.length - b.runes.length || a.level - b.level,
};

const isStarred = (r) => state.favorites.includes(r.name);

/** Marks what is missing only once the player has entered some runes. */
const lacking = (r) => (ownsAnyRune() ? missingRunes(r) : []);

const filters = () => {
  const bases = [...new Set(D2.runewords.flatMap((r) => r.on))].toSorted();
  return `${SEARCH_FIELD}<label>Base <select name="on"><option value="">All</option>${options(sameLabels(bases))}</select></label><label>Sockets <select name="n"><option value="">All</option>${options(sameLabels([2, 3, 4, 5, 6]))}</select></label><label>Max level <input name="max" type="number" min="1" max="99"></label><label><input name="can" type="checkbox"> Can make</label><label><input name="fav" type="checkbox"> Starred</label><label><input name="top" type="checkbox"> Popular</label><label><input name="rotw" type="checkbox"> New in RotW</label><label>Sort <select name="sort">${options(
    [
      ['name', 'Name'],
      ['level', 'Level'],
      ['sockets', 'Sockets'],
    ],
  )}</select></label>${viewSwitch()}`;
};

const searchText = (r) => [
  r.name,
  r.former || '',
  r.runes.join(' '),
  r.runes.join(''),
  ...r.variants.flatMap((v) => v.stats),
];

const passes = (r, f) =>
  matches(f.q, ...searchText(r)) &&
  (!f.on || r.on.includes(f.on)) &&
  (!f.n || r.runes.length === Number(f.n)) &&
  (!f.max || r.level <= Number(f.max)) &&
  (!f.can || !missingRunes(r).length) &&
  (!f.fav || isStarred(r)) &&
  (!f.top || r.top) &&
  (!f.rotw || r.rotw);

const starButton = (r) => {
  const on = isStarred(r);
  return `<button data-fav="${esc(r.name)}" aria-pressed="${on}" aria-label="Star ${esc(r.name)}">${on ? 'Starred' : 'Star'}</button>`;
};

const wordCard = (r) => `<article class="tip">${wordTip(r, lacking(r), starButton(r))}</article>`;

const wordRow = (r) => {
  const lack = lacking(r);
  return row([
    starButton(r),
    `<span class="name runeword">${esc(r.name)}</span>${tag(r.tag)}${r.rotw ? ' <span class="tag">RotW</span>' : ''}<br><span class="dim">${r.runes.length} sockets: ${basesLink(r)}</span>`,
    r.runes.map((name) => rune(name, lack.includes(name))).join(' '),
    numberCell(r.level),
    r.variants
      .map((v) => (r.variants.length > 1 ? `<b>${esc(v.on)}</b>` : '') + stats(v.stats))
      .join(''),
  ]);
};

const wordTable = (rows, sort) => {
  const heading = (key, label) =>
    `<th${sort === key ? ' aria-sort="ascending"' : ''}><button data-sort="${key}">${label}</button></th>`;
  return table(
    [
      '<th></th>',
      heading('name', 'Runeword'),
      heading('sockets', 'Runes'),
      heading('level', 'Level'),
      'Stats',
    ],
    rows.map(wordRow),
    true,
  );
};

const drawList = (f) => {
  const found = D2.runewords.filter((r) => passes(r, f)).toSorted(SORTS[f.sort]);
  const rows = nameFirst(found, f.q);
  return [showsCards() ? cardGrid(rows.map(wordCard)) : wordTable(rows, f.sort), rows.length];
};

function drawShoppingList() {
  const wanted = runesFor(D2.runewords.filter(isStarred));
  const left = D2.runes.filter((r) => wanted[r.name] > owned(r.name));
  const text = left.length
    ? left.map((r) => `${wanted[r.name] - owned(r.name)}x ${rune(r.name)}`).join(' ')
    : 'nothing, you own every rune.';
  $('#manifest').innerHTML = Object.keys(wanted).length
    ? `<p><b>Still needed for starred runewords:</b> ${text}</p>`
    : '';
}

export function runewordsPage(query) {
  listShell(
    'Runewords',
    '<p>Runes go in this exact order, into a normal or superior base with exactly that many sockets. Values include the runes. The star adds a runeword to your shopping list.</p><div id="manifest"></div>',
  );
  const update = filteredList(filters(), drawList, query);
  drawShoppingList();
  onViewChange(update);
  $('#list').addEventListener('click', (e) => {
    const button = e.target.closest('button');
    if (!button) return;
    if (button.dataset.sort) $('[name=sort]').value = button.dataset.sort;
    else toggle(state.favorites, button.dataset.fav);
    update();
    drawShoppingList();
  });
}
