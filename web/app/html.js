// Small pieces of HTML that every page uses.

import { $$, esc, main } from './dom.js';

export const TIER = ['Normal', 'Exceptional', 'Elite'];
export const className = (c) => D2.classNames[c] || 'Mercenary';

export const icon = (key, alt = '') =>
  D2.icons[key] ? `<img class="icon" src="${D2.icons[key]}" alt="${esc(alt)}">` : '';
export const rune = (name, dimmed, plain) =>
  `<span class="r rune${dimmed ? ' no' : ''}"${plain ? '' : ` data-tip="r:${name}"`}>${icon('rune-' + name.toLowerCase())} ${name}</span>`;
/** Text with the names of its runes in their color. */
export const runeNames = (text) =>
  esc(text).replaceAll(/\b[A-Z][a-z]+ Runes?\b/g, '<span class="rune">$&</span>');
export const stats = (lines) =>
  `<ul class="stats">${lines.map((l) => `<li>${esc(l)}</li>`).join('')}</ul>`;
export const tag = (t) =>
  t
    ? ` <span class="tag now" title="Changed in patch 3.4. Online non-ladder and LoD have the older version.">3.4 ladder/offline</span>`
    : '';
export const colorDamage = (text) =>
  esc(text).replaceAll(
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
const pictureUrls = new Map();
/** The address of a built-in picture. The same one can appear in many rows, so it is made once. */
export function blobUrl(key) {
  if (!pictureUrls.has(key)) {
    const [head, body] = D2.icons[key].split(',');
    const bytes = Uint8Array.from(atob(body), (c) => c.charCodeAt(0));
    const type = head.slice('data:'.length, -';base64'.length);
    pictureUrls.set(key, URL.createObjectURL(new Blob([bytes], { type })));
  }
  return pictureUrls.get(key);
}
/** An item's picture, by the name of the picture. */
export const picture = (name) =>
  name
    ? `<img class="art" src="${blobUrl(`item-${name}`)}" alt="" loading="lazy" decoding="async">`
    : '';
/** Text with a picture in front of it. */
export const withPicture = (name, html) => framed(picture(name), html);
/** Text with a finished picture or icon in front of it, or just the text when there is none. */
export const framed = (image, html) =>
  image
    ? `<div class="with-art"><span class="frame">${image}</span><div>${html}</div></div>`
    : html;
/** The picture of a base item, or of an item in the picture list. */
export const itemArt = (name) => D2.itemArt[name] || D2.bases.find((b) => b.name === name)?.art;
/** A text table with a picture in front of each item and boss that has one. */
export const itemTable = (rows, head) =>
  table(
    head,
    rows.map((r) => row(r.map((text) => withPicture(D2.itemArt[text], esc(text))))),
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

/** Damage types, each in its color. */
export const immune = (types) => types.map((t) => `<span class="${t}">${t}</span>`).join(', ');

/** The same text as value and label, for a list of select options. */
export const sameLabels = (list) => list.map((x) => [x, x]);
