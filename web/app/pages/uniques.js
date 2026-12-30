// Unique items.

import { TIER, options, table } from '../html.js';
import { ITEM_HEAD, cardLegend, itemCard, itemRow } from '../item-lists.js';
import {
  SEARCH_FIELD,
  filteredList,
  listShell,
  matches,
  nameFirst,
  onViewChange,
  showsCards,
  viewSwitch,
} from '../lists.js';

export function uniquesPage(query) {
  listShell(
    'Unique items',
    `<p>An item drops only from monsters whose level is at least its qlvl. <b>3.4 ladder/offline</b> marks stats that online non-ladder does not have yet.</p>${cardLegend()}`,
  );
  const kinds = [...new Set(D2.uniques.map((u) => u.kind))].toSorted();
  const update = filteredList(
    `${SEARCH_FIELD}<label>Type <select name="kind"><option value="">All</option>${options(kinds.map((k) => [k, k]))}</select></label><label>Base <select name="tier"><option value="">All</option>${options(TIER.map((t, i) => [i, t]))}</select></label><label>Max level <input name="max" type="number" min="1" max="99"></label><label><input name="now" type="checkbox"> Changed in 3.4</label>${viewSwitch()}`,
    (f) => {
      const rows = nameFirst(
        D2.uniques.filter(
          (u) =>
            matches(f.q, u.name, u.base, ...u.stats) &&
            (!f.kind || u.kind === f.kind) &&
            (f.tier === '' || u.tier === Number(f.tier)) &&
            (!f.max || u.level <= Number(f.max)) &&
            (!f.now || u.tag),
        ),
        f.q,
      );
      return [
        showsCards()
          ? `<div class="tips">${rows.map((u) => itemCard(u, 'unique')).join('')}</div>`
          : table(
              ITEM_HEAD,
              rows.map((u) => itemRow(u, 'unique')),
              true,
            ),
        rows.length,
      ];
    },
    query,
  );
  onViewChange(update);
}
