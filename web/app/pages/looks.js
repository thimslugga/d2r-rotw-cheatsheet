// What each body armor looks like on each class, as one picture with names added around it.

import { esc, main } from '../dom.js';
import { className } from '../html.js';

// Where each class starts in the picture, in percent of its height.
const CLASS_ROWS = [
  ['ama', 10.5],
  ['ass', 21.2],
  ['bar', 31.7],
  ['dru', 42.7],
  ['nec', 53.8],
  ['pal', 64.2],
  ['sor', 76],
  ['war', 86.3],
];

const classLabels = () =>
  CLASS_ROWS.map(([code, top]) => `<span style="top:${top}%">${className(code)}</span>`).join('');

export function looksPage() {
  const names = D2.armorLooks.map((tiers) => tiers.map(esc).join('<br>'));
  main.innerHTML = `<h1>Armor looks</h1><p>Body armor as it appears on each class. The normal, exceptional and elite versions of an armor look the same, so each column has three names. Scroll the picture to see all of it.</p>
    <div class="looks" tabindex="0" role="region" aria-label="Armor looks"><div class="looks-names">${['No armor', ...names].map((n) => `<span>${n}</span>`).join('')}</div><div class="looks-picture"><div class="looks-classes">${classLabels()}</div><img src="${D2.icons['armor-looks']}" width="1859" height="2000" alt="All eight classes, each in all fifteen kinds of body armor"></div></div>`;
}
