// Areas of each act: monster levels, waypoints, the way on, and immunities.

import { esc } from '../dom.js';
import { icon, immune, numberCell, options, row, sameLabels, table } from '../html.js';
import {
  SEARCH_FIELD,
  actFilter,
  byAct,
  filteredList,
  listShell,
  matches,
  nameFirst,
} from '../lists.js';

const TOP_LEVEL = 85;
const IMMUNITIES = ['Physical', 'Magic', 'Fire', 'Lightning', 'Cold', 'Poison'];

const filters = () =>
  `${SEARCH_FIELD}${actFilter()}<label><input name="top" type="checkbox"> Hell level 85</label><label><input name="wp" type="checkbox"> Waypoint</label><label>Not immune to <select name="im"><option value="">-</option>${options(sameLabels(IMMUNITIES))}</select></label>`;

const passes = (a, f) =>
  matches(f.q, a.name, a.dir) &&
  (!f.act || a.act === Number(f.act)) &&
  (!f.top || a.levels?.[2] >= TOP_LEVEL) &&
  (!f.wp || a.wp) &&
  (!f.im || (a.levels && !a.immune.includes(f.im)));

const levelCells = ({ levels }) =>
  levels
    ? levels.map((l) => `<td class="n${l >= TOP_LEVEL ? ' hit' : ''}">${l}</td>`)
    : ['<td class="dim" colspan="3">no monsters</td>'];

const areaRow = (a) =>
  row([
    `<td class="nw name">${esc(a.name)}${a.wp ? ' ' + icon('wp', 'Waypoint') : ''}</td>`,
    ...levelCells(a),
    ...['monsters', 'packs'].map((what) => numberCell(D2.population[a.id]?.[what])),
    esc(a.dir || ''),
    immune(a.immune),
  ]);

const areaTable = (areas) =>
  table(
    [
      'Area',
      'Normal',
      'NM',
      'Hell',
      'Monsters',
      'Packs',
      'Way to the next area',
      'Immune monsters in Hell',
    ],
    areas.map(areaRow),
    true,
  );

const drawList = (f) => {
  const rows = nameFirst(
    D2.areas.filter((a) => passes(a, f)),
    f.q,
  );
  // A text search lists its best matches first, so it does not split them by act.
  const tables = f.q ? areaTable(rows) : byAct(rows, areaTable);
  return [
    `${tables}<p class="dim">Monsters and packs are averages for Hell without a terror zone. Packs are champions, uniques and super uniques. Immunities come from the normal monster list of each area. Bosses, minions they bring and random unique modifiers can add more.</p>`,
    rows.length,
  ];
};

export function actsPage(query) {
  const legend = D2.directionLegend.map(([a, b]) => `<b>${a}:</b> ${b}`).join(' ');
  listShell(
    'Acts, maps and waypoints',
    `<p>Level of the monsters in each area, where the waypoints are, and the way to the next area. Directions count from the entrance. ${legend}</p>`,
  );
  filteredList(filters(), drawList, query);
}
