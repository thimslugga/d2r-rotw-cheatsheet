// Filtered lists: the filter bar, cards or table, and splitting rows by act.

import { $, $$, main, searchable } from './dom.js';
import { labelCells, options, sameLabels } from './html.js';
import { save, state } from './state.js';

/** Cards or table, remembered for all item lists. */
export const viewSwitch = () =>
  `<span class="seg" role="group" aria-label="View">${[
    ['cards', 'Cards'],
    ['table', 'Table'],
  ]
    .map(
      ([v, l]) =>
        `<button type="button" data-view="${v}" aria-pressed="${(state.view || 'cards') === v}">${l}</button>`,
    )
    .join('')}</span>`;
export const showsCards = () => state.view !== 'table';
export const onViewChange = (update) =>
  $('.seg', main).addEventListener('click', (e) => {
    const v = e.target.dataset.view;
    if (!v) return;
    state.view = v;
    save();
    $$('.seg button', main).forEach((b) => b.setAttribute('aria-pressed', b.dataset.view === v));
    update();
  });

/** A filtered list page. draw() returns [html, count]; the filters keep focus because only the list is redrawn. */
export function filteredList(filters, draw, query) {
  $('.bar', main).insertAdjacentHTML('afterbegin', filters);
  const text = $('[name=q]', main);
  if (text && query) text.value = query;
  const update = () => {
    const f = Object.fromEntries(
      $$('.bar [name]', main).map((e) => [e.name, e.type === 'checkbox' ? e.checked : e.value]),
    );
    f.q = searchable((f.q || '').trim());
    const [html, count] = draw(f);
    $('#list').innerHTML =
      count === 0 ? '<p>Nothing matches these filters. Clear the text or choose All.</p>' : html;
    labelCells();
    $('.bar output', main).textContent = `${count} shown`;
  };
  $('.bar', main).addEventListener('input', update);
  update();
  return update;
}
export const listShell = (title, intro = '') => {
  main.innerHTML = `<h1>${title}</h1>${intro}<div class="bar"><output></output></div><div id="list"></div>`;
};
export const SEARCH_FIELD =
  '<input name="q" type="search" placeholder="Filter by name or stat" aria-label="Filter">';
export const matches = (q, ...texts) => !q || searchable(texts.join(' ')).includes(q);

/** Filters also match stats, so put items whose own name matches ahead of the rest. */
export const nameFirst = (rows, q) => {
  if (!q) return rows;
  const rank = (r) => {
    const n = searchable(r.name);
    if (n === q) return 0;
    return n.includes(q) ? 1 : 2;
  };
  return rows
    .map((r, i) => [rank(r), i, r])
    .toSorted((a, b) => a[0] - b[0] || a[1] - b[1])
    .map((x) => x[2]);
};

const ACTS = [1, 2, 3, 4, 5];
export const actFilter = () =>
  `<label>Act <select name="act"><option value="">All</option>${options(sameLabels(ACTS))}</select></label>`;

/** One heading and table for each act that has rows. */
export const byAct = (rows, toTable) =>
  Object.entries(Object.groupBy(rows, (r) => r.act))
    .map(([act, inAct]) => `<h2>Act ${act}</h2>${toTable(inAct)}`)
    .join('');

export const cardGrid = (items) => `<div class="tips">${items.join('')}</div>`;
