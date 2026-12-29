// Set items.

import { esc } from '../dom.js';
import { className, table } from '../html.js';
import { ITEM_HEAD, itemCard, itemRow } from '../item-lists.js';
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
import { setBonus } from '../tooltips.js';

export function setsPage(query) {
  listShell('Set items');
  const update = filteredList(
    `${SEARCH_FIELD}${viewSwitch()}`,
    (f) => {
      const sets = nameFirst(
        D2.sets.filter((s) =>
          matches(f.q, s.name, ...s.full, ...s.items.flatMap((i) => [i.name, i.base, ...i.stats])),
        ),
        f.q,
      );
      return [
        sets
          .map(
            (s) =>
              `<h2 class="set">${esc(s.name)}${s.cls ? ` <span class="tag">${className(s.cls)}</span>` : ''}${s.items[0].source ? ' <span class="tag">China only</span>' : ''}</h2><div class="setplate">${setBonus([...s.partial, ['Full set', s.full]])}</div>${
                showsCards()
                  ? `<div class="tips">${s.items.map((i) => itemCard(i, 'set')).join('')}</div>`
                  : table(
                      ITEM_HEAD,
                      s.items.map((i) => itemRow(i, 'set', setBonus(i.partial))),
                      true,
                    )
              }`,
          )
          .join(''),
        sets.length,
      ];
    },
    query,
  );
  onViewChange(update);
}
