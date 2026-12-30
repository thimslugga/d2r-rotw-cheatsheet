// Set items.

import { esc } from '../dom.js';
import { className, stats, table } from '../html.js';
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
import { setBonus } from '../tooltips.js';

/** The bonuses of a set, one column for each number of items worn. */
const bonusPanel = (set) =>
  `<div class="set-bonus">${[...set.partial, [`Full set (${set.items.length})`, set.full]]
    .map(([worn, lines]) => `<section><h3>${esc(worn)}</h3>${stats(lines)}</section>`)
    .join('')}</div>`;

export function setsPage(query) {
  listShell(
    'Set items',
    `<p>The panel under each name shows what the set gives for the number of items you wear. Each step adds to the ones before it. Green lines on an item are its own set bonuses.</p>${cardLegend()}`,
  );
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
              `<h2 class="set">${esc(s.name)}${s.cls ? ` <span class="tag">${className(s.cls)}</span>` : ''}${s.items[0].source ? ' <span class="tag">China only</span>' : ''}</h2>${bonusPanel(s)}${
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
