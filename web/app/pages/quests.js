// Quests of each act and what they give.

import { esc } from '../dom.js';
import { numberCell, row, table, withPicture } from '../html.js';
import {
  SEARCH_FIELD,
  actFilter,
  byAct,
  filteredList,
  listShell,
  matches,
  nameFirst,
} from '../lists.js';

const DIFFICULTIES = 3;
// What stays on the character: reward, quests, amount per difficulty.
const PERMANENT = [
  ['Skill points', 'Den of Evil 1, Radament 1, Izual 2', 4],
  ['Stat points', "Lam Esen's Tome", 5],
  ['Life', 'The Golden Bird', 20],
  ['All resistances', 'Prison of Ice', 10],
  ['Respecs', 'Den of Evil', 1],
];

const permanentRewards = () =>
  `<h2>Permanent rewards</h2>${table(
    ['Reward', 'From', 'Per difficulty', 'All three'],
    PERMANENT.map(([what, from, amount]) =>
      row([what, from, numberCell(amount), numberCell(DIFFICULTIES * amount)]),
    ),
  )}`;

const passes = (q, f) =>
  matches(f.q, q.name, q.area, q.task, q.reward) &&
  (!f.act || q.act === Number(f.act)) &&
  (!f.required || q.required);

const questRow = (q) =>
  row([
    withPicture(
      q.art,
      `<b>${esc(q.name)}</b>${q.required ? ' <span class="tag">Required</span>' : ''}`,
    ),
    `<a href="#acts/${encodeURIComponent(q.area)}">${esc(q.area)}</a>`,
    esc(q.task),
    esc(q.reward),
  ]);

const questTable = (quests) =>
  table(['Quest', 'Where', 'What to do', 'Reward'], quests.map(questRow), true);

const drawList = (f) => {
  const rows = nameFirst(
    D2.quests.filter((q) => passes(q, f)),
    f.q,
  );
  const filtering = f.q || f.act || f.required;
  return [(filtering ? '' : permanentRewards()) + byAct(rows, questTable), rows.length];
};

export function questsPage(query) {
  listShell(
    'Quests and rewards',
    '<p>You get each reward once per difficulty. Required quests open the way to the next act or difficulty.</p>',
  );
  filteredList(
    `${SEARCH_FIELD}${actFilter()}<label><input name="required" type="checkbox"> Required</label>`,
    drawList,
    query,
  );
}
