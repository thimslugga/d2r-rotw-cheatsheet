// What each body armor looks like on each class, as one picture with names added around it.

import { esc, main } from '../dom.js';
import { className, link } from '../html.js';

// Where each class starts in the picture, in percent of its height.
const CLASS_ROWS = [
  ['ama', 11.6],
  ['ass', 23.9],
  ['bar', 35.8],
  ['dru', 48],
  ['nec', 60.3],
  ['pal', 72.2],
  ['sor', 85],
];

const classLabels = () =>
  CLASS_ROWS.map(([code, top]) => `<span style="top:${top}%">${className(code)}</span>`).join('');

export function looksPage() {
  const names = D2.armorLooks.map((tiers) => tiers.map(esc).join('<br>'));
  main.innerHTML = `<h1>Armor looks</h1><p>Body armor as it appears on each class. The normal, exceptional and elite versions of an armor look the same, so each column has three names. Scroll the picture to see all of it.</p>
    <div class="looks" tabindex="0" role="region" aria-label="Armor looks"><div class="looks-names">${['No armor', ...names].map((n) => `<span>${n}</span>`).join('')}</div><div class="looks-picture"><div class="looks-classes">${classLabels()}</div><img src="${D2.icons['armor-looks']}" width="2000" height="1918" alt="Seven classes, each in all fifteen kinds of body armor"></div></div>
    <p class="dim">Picture by u/LindeRKV, known as Cryptography on d2jsp: ${link('https://diablo2.io/forums/diablo-2-resurrected-base-armor-appearance-layout-updated-v1-0-66606-t431390.html', 'original post')}. It is from before Reign of the Warlock, so the Warlock is missing. Names are from the game tables.</p>`;
}
