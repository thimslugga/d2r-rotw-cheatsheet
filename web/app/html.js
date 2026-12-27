// Small pieces of HTML that every page uses.

import { $$, esc, main } from './dom.js';

export const TIER = ['Normal', 'Exceptional', 'Elite'];
export const className = (c) => D2.classNames[c] || 'Mercenary';

export const icon = (key, alt = '') =>
  D2.icons[key] ? `<img class="icon" src="${D2.icons[key]}" alt="${esc(alt)}">` : '';
export const rune = (name, dimmed, plain) =>
  `<span class="r rune${dimmed ? ' no' : ''}"${plain ? '' : ` data-tip="r:${name}"`}>${icon('rune-' + name.toLowerCase())} ${name}</span>`;
export const stats = (lines) =>
  `<ul class="stats">${lines.map((l) => `<li>${esc(l)}</li>`).join('')}</ul>`;
export const tag = (t) =>
  t
    ? ` <span class="tag now" title="Changed in patch 3.4. Online non-ladder and LoD have the older version.">3.4 ladder/offline</span>`
    : '';
export const colorDamage = (text) =>
  esc(text).replace(
    /\b(Fire|Cold|Lightning|Poison|Magic|Physical)\b(?! Items)/g,
    '<span class="$1">$1</span>',
  );
export const table = (head, rows, wide) =>
  `<div class="scroll${wide ? ' wide-wrap' : ''}"><table${wide ? ' class="wide"' : ''}><thead><tr>${head.map((h) => (h.startsWith('<th') ? h : `<th>${h}</th>`)).join('')}</tr></thead><tbody>${rows.join('')}</tbody></table></div>`;
export const row = (cells) =>
  `<tr>${cells.map((c) => (typeof c === 'string' && c.startsWith('<td') ? c : `<td>${c ?? ''}</td>`)).join('')}</tr>`;
export const numberCell = (v) => `<td class="n">${v || v === 0 ? v : '-'}</td>`;
export const options = (list, chosen) =>
  list
    .map(
      ([v, l]) =>
        `<option value="${esc(v)}"${String(v) === String(chosen) ? ' selected' : ''}>${esc(l)}</option>`,
    )
    .join('');
export const textTable = (rows, head) =>
  table(
    head,
    rows.map((r) => row(r.map(esc))),
  );
export const link = (url, label) =>
  `<a href="${esc(url)}" target="_blank" rel="noopener">${esc(label)}</a>`;
export const bullets = (items) => `<ul>${items.map((i) => `<li>${esc(i)}</li>`).join('')}</ul>`;
export const section = (title, body) => `<section><h2>${title}</h2>${body}</section>`;

/** Copy each column heading into its cells; narrow screens stack the cells and show it there. */
export const labelCells = () =>
  $$('.wide-wrap table', main).forEach((t) => {
    const heads = $$('thead th', t).map((h) => h.textContent);
    $$('tbody tr', t).forEach((tr) =>
      [...tr.cells].forEach((c, i) => (c.dataset.h = heads[i] || '')),
    );
  });

const GEM = {
  Fire: 'ruby',
  Cold: 'sapphire',
  Lightning: 'topaz',
  Poison: 'emerald',
  Magic: 'amethyst',
  Physical: 'skull',
};
export const immune = (types) =>
  types.map((t) => `<span class="imm ${t}">${icon(`gem-${GEM[t]}_perfect`)} ${t}</span>`).join(' ');

/** The same text as value and label, for a list of select options. */
export const sameLabels = (list) => list.map((x) => [x, x]);
