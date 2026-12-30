// Item, runeword and rune cards, and the tooltip that shows them.

import { $, esc } from './dom.js';
import { picture, rune, stats, tag } from './html.js';

export const setBonus = (b) =>
  b
    .map(
      ([when, lines]) =>
        `<div><span class="dim">${esc(when)}:</span> <span class="set">${esc(lines.join(', '))}</span></div>`,
    )
    .join('');
export const itemTip = (i, color) =>
  `${picture(i.art)}<h3 class="${color}">${esc(i.name)}</h3><div class="base ${color}">${esc(i.base)}</div><div class="req">Required Level: ${i.level}</div>${stats(i.stats)}${i.partial?.length ? `<div class="bonus">${setBonus(i.partial)}</div>` : ''}${i.source ? `<div class="bonus dim">From: ${esc(i.source)}</div>` : ''}<footer><span>qlvl ${i.qlvl}</span>${i.tc ? `<span>TC ${i.tc}</span>` : ''}${tag(i.tag)}</footer>`;
/** Link to the bases that can hold a runeword. */
export const basesLink = (r) =>
  `<a href="#items/${r.types.join('+')}:${r.runes.length}">${esc(r.on.join(', '))}</a>`;
export const wordTip = (r, lack = [], foot = '') =>
  `<h3 class="name runeword">${esc(r.name)}</h3>${r.former ? `<div class="base dim">Once called ${esc(r.former)}</div>` : ''}<div class="base dim bases">${r.runes.length} sockets: ${basesLink(r)}</div><div class="stones">${r.runes.map((x) => rune(x, lack.includes(x), true)).join('')}</div><div class="req">Required Level: ${r.level}</div>${r.variants.map((v) => (r.variants.length > 1 ? `<div class="on">${esc(v.on)}</div>` : '') + stats(v.stats)).join('')}<footer>${foot}${r.rotw ? '<span class="tag">New in RotW</span>' : ''}${tag(r.tag)}</footer>`;
const runeTip = (r) =>
  `<h3 class="rune">${r.name} Rune</h3><div class="req">Required Level: ${r.level}</div>${[
    ['Weapon', r.weapon],
    ['Armor and helm', r.helm],
    ['Shield', r.shield],
  ]
    .map(([l, t]) => `<div class="on">${l}</div>${stats(t)}`)
    .join('')}`;
const TIPS = new Map([
  ...D2.uniques.map((u) => ['u:' + u.name, () => itemTip(u, 'unique')]),
  ...D2.sets.flatMap((s) => s.items.map((i) => ['s:' + i.name, () => itemTip(i, 'set')])),
  ...D2.runewords.map((r) => ['w:' + r.name, () => wordTip(r)]),
  ...D2.runes.map((r) => ['r:' + r.name, () => runeTip(r)]),
]);
export const hint = (id, color, label) =>
  `<span class="${color}" data-tip="${esc(id)}" tabindex="0">${esc(label)}</span>`;
const tipBox = $('#tip');
export const showTip = (el) => {
  const make = TIPS.get(el.dataset.tip);
  if (!make) return;
  tipBox.innerHTML = make();
  tipBox.hidden = false;
  const at = el.getBoundingClientRect(),
    box = tipBox.getBoundingClientRect(),
    gap = 10;
  const right = at.right + gap + box.width < innerWidth;
  const left = right ? at.right + gap : at.left - gap - box.width;
  tipBox.style.left =
    Math.max(8, Math.min(left < 8 ? at.left : left, innerWidth - box.width - 8)) + 'px';
  const below = !right && left < 8 ? at.bottom + gap : at.top - 20;
  tipBox.style.top = Math.max(8, Math.min(below, innerHeight - box.height - 8)) + 'px';
};
export const hideTip = () => {
  tipBox.hidden = true;
};

/** Show an item's tooltip while the pointer or the focus is on its name. */
export function initTooltips() {
  for (const [on, off] of [
    ['mouseover', 'mouseout'],
    ['focusin', 'focusout'],
  ]) {
    document.addEventListener(on, (e) => {
      const el = e.target.closest?.('[data-tip]');
      if (el) showTip(el);
    });
    document.addEventListener(off, (e) => {
      if (e.target.closest?.('[data-tip]')) hideTip();
    });
  }
  addEventListener('scroll', hideTip, { passive: true });
}
