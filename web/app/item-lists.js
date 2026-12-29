// Rows and cards of unique and set items.

import { esc } from './dom.js';
import { numberCell, row, stats, tag, withPicture } from './html.js';
import { itemTip } from './tooltips.js';

export const itemRow = (i, color, extra = '') =>
  row([
    withPicture(
      i.art,
      `<span class="name ${color}">${esc(i.name)}</span>${tag(i.tag)}<br><span class="dim">${esc(i.base)}</span>${i.source ? `<br><span class="dim">From: ${esc(i.source)}</span>` : ''}`,
    ),
    numberCell(i.level),
    numberCell(i.qlvl),
    numberCell(i.tc),
    stats(i.stats) + extra,
  ]);
export const itemCard = (i, color) => `<article class="tip">${itemTip(i, color)}</article>`;
export const ITEM_HEAD = ['Item', 'Level', 'qlvl', 'TC', 'Stats'];

export const uniqueCards = (test) =>
  `<div class="tips">${D2.uniques
    .filter(test)
    .map((u) => itemCard(u, 'unique'))
    .join('')}</div>`;
