// Base items: sockets, damage or defense, and the set and unique items each base can become.

import { $, esc } from '../dom.js';
import {
  TIER,
  className,
  numberCell,
  options,
  row,
  sameLabels,
  table,
  withPicture,
} from '../html.js';
import { SEARCH_FIELD, filteredList, listShell, matches, nameFirst } from '../lists.js';
import { hint } from '../tooltips.js';

const WEIGHTS = { 0: 'light', 5: 'medium', 10: 'heavy' };

/** Set and unique items by the code of their base. */
const SPECIALS = Object.groupBy(
  [
    ...D2.sets.flatMap((set) =>
      set.items.map((i) => ({ code: i.code, id: 's:' + i.name, color: 'set', name: i.name })),
    ),
    ...D2.uniques.map((u) => ({
      code: u.code,
      id: 'u:' + u.name,
      color: 'unique',
      name: u.name,
    })),
  ],
  (x) => x.code,
);
const specials = (b) => SPECIALS[b.code] || [];

/** All bases by type, with the normal, exceptional and elite version of a base together. */
const sortedBases = () => {
  const families = [...new Set(D2.bases.map((b) => b.family))];
  return D2.bases.toSorted(
    (a, b) =>
      a.kind.localeCompare(b.kind) ||
      families.indexOf(a.family) - families.indexOf(b.family) ||
      a.tier - b.tier,
  );
};

const damage = (b) =>
  [
    ['', b.one],
    ['2H ', b.two],
    ['throw ', b.throw],
  ]
    .filter(([, range]) => range)
    .map(([label, range]) => label + range.join('-'))
    .join('<br>');

const defense = (b) => `${b.def.join('-')} defense${b.block ? `<br>${b.block}% block` : ''}`;

const speedOrWeight = (b) => (b.slot === 'weapons' ? b.wsm : WEIGHTS[b.weight] || '-');

const baseRow = (b) =>
  row([
    withPicture(
      b.art,
      `<span class="name">${esc(b.name)}</span><br><span class="dim">${TIER[b.tier]}</span>`,
    ),
    esc(b.kind) + (b.cls ? `<br><span class="tag">${className(b.cls)}</span>` : ''),
    specials(b)
      .map((x) => hint(x.id, x.color, x.name))
      .join('<br>'),
    `<td class="nw">${b.def ? defense(b) : damage(b)}</td>`,
    numberCell(speedOrWeight(b)),
    numberCell(b.sockets.join(' / ')),
    numberCell(b.level),
    numberCell(`${b.str} / ${b.dex}`),
    numberCell(`${b.qlvl} / ${b.tc}`),
  ]);

const baseTable = (rows) =>
  table(
    [
      'Item',
      'Type',
      'Set and unique items',
      'Damage or defense',
      'Speed or weight',
      'Sockets by ilvl 1-25 / 26-40 / 41+',
      'Level',
      'Str / Dex',
      'qlvl / TC',
    ],
    rows.map(baseRow),
    true,
  );

const filters = (sockets) => {
  const kinds = [...new Set(D2.bases.map((b) => b.kind))].toSorted();
  return `${SEARCH_FIELD}<label>Type <select name="kind"><option value="">All</option>${options(sameLabels(kinds))}</select></label><label>Tier <select name="tier"><option value="">All</option>${options(TIER.map((t, i) => [i, t]))}</select></label><label>Can have sockets <select name="n"><option value="">Any</option>${options(
    sameLabels([1, 2, 3, 4, 5, 6]),
    sockets,
  )}</select></label><label><input name="special" type="checkbox"> Has a set or unique</label>`;
};

const passes = (b, f) =>
  matches(f.q, b.name, b.kind, ...specials(b).map((x) => x.name)) &&
  (!f.kind || b.kind === f.kind) &&
  (f.tier === '' || b.tier === Number(f.tier)) &&
  (!f.n || b.sockets[2] >= Number(f.n)) &&
  (!f.special || specials(b).length > 0);

/** Runeword links look like "swor+pala:4": the item types it fits and its sockets. */
const parseRunewordLink = (query = '') => {
  if (!query.includes(':')) return null;
  const [types, sockets] = query.split(':');
  return types && { types: types.split('+'), sockets };
};

export function basesPage(query) {
  listShell(
    'Base items',
    '<p>Every weapon and armor base: its sockets, and the set and unique items it can become. An unidentified gold Shako can only be Harlequin Crest, so check here before you trade for an unidentified item.</p><p class="dim">Larzuk gives a white base its maximum sockets for its item level; the cube rolls 1 to 6, capped at that maximum. Speed is WSM, where lower is faster. Armor weight slows running and stamina.</p>',
  );
  let runeword = parseRunewordLink(query);
  if (runeword)
    $('.bar').insertAdjacentHTML(
      'beforebegin',
      '<p id="only">Showing bases for one runeword. <button>Show all items</button></p>',
    );
  const bases = sortedBases();
  const fitsRuneword = (b) => !runeword || runeword.types.some((t) => b.is.includes(t));
  const update = filteredList(
    filters(runeword?.sockets),
    (f) => {
      const rows = nameFirst(
        bases.filter((b) => passes(b, f) && fitsRuneword(b)),
        f.q,
      );
      return [baseTable(rows), rows.length];
    },
    runeword ? '' : query,
  );
  $('#only button')?.addEventListener('click', () => {
    runeword = null;
    $('[name=n]').value = '';
    $('#only').remove();
    update();
  });
}
