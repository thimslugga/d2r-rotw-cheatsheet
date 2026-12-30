// The search box over pages, items, areas, quests and recipes.

import { $, $$, esc, searchable } from './dom.js';
import { PAGE_LINKS } from './navigation.js';
import { hideTip, showTip } from './tooltips.js';

const MOST_RESULTS = 30;
const NO_MATCH =
  '<p>No match. To search item stats, use the filter on the Unique items, Set items or Runewords page.</p>';

const filteredLink = (page, name) => `${page}/${encodeURIComponent(name)}`;

const itemEntry = (item, { page, kind, tip, color }) => ({
  label: item.name,
  kind,
  target: filteredLink(page, item.name),
  tip: tip + item.name,
  color,
});

const setEntries = (set) => [
  { label: set.name, kind: 'Set', target: filteredLink('sets', set.name) },
  ...set.items.map((i) =>
    itemEntry(i, { page: 'sets', kind: 'Set ' + i.base, tip: 's:', color: 'set' }),
  ),
];

/** Everything the box finds: what to show, where it leads, and its tooltip if it has one. */
const ENTRIES = [
  ...PAGE_LINKS.map(({ id, name, short }) => ({
    label: name,
    kind: 'Page' + (short ? ': ' + short : ''),
    target: id,
  })),
  ...D2.runewords.map((r) =>
    itemEntry(r, {
      page: 'runewords',
      kind: r.former ? `Runeword, once called ${r.former}` : 'Runeword',
      tip: 'w:',
      color: 'runeword',
    }),
  ),
  ...D2.uniques.map((u) =>
    itemEntry(u, { page: 'uniques', kind: 'Unique ' + u.base, tip: 'u:', color: 'unique' }),
  ),
  ...D2.sets.flatMap(setEntries),
  ...D2.bases.map((b) => ({
    label: b.name,
    kind: 'Item, ' + b.kind,
    target: filteredLink('items', b.name),
  })),
  ...D2.skills.map((s) => ({
    label: s.name,
    kind: D2.classNames[s.cls] + ' skill',
    target: filteredLink('skills', s.name),
  })),
  ...D2.areas.map((a) => ({
    label: a.name,
    kind: 'Area, act ' + a.act,
    target: filteredLink('acts', a.name),
  })),
  ...D2.quests.map((q) => ({
    label: q.name,
    kind: 'Quest, act ' + q.act,
    target: filteredLink('quests', q.name),
  })),
  ...D2.shrines.map((s) => ({ label: s.name + ' Shrine', kind: s.effect, target: 'shrines' })),
  ...D2.runes.map((r) => ({
    label: r.name + ' rune',
    kind: 'Rune',
    target: 'runes',
    tip: 'r:' + r.name,
    color: 'rune',
  })),
  ...D2.cube.map((c) => ({
    label: c.out,
    kind: 'Cube: ' + c.in,
    target: filteredLink('cube', c.out),
  })),
  ...D2.glossary.map(([term, meaning]) => ({ label: term, kind: meaning, target: 'glossary' })),
];

/** Entries that have every word; labels that start with or contain the whole text come first. */
function findEntries(text) {
  const words = text.split(/\s+/);
  const rank = ({ label }) => {
    const name = searchable(label);
    if (name.startsWith(text)) return 0;
    return name.includes(text) ? 1 : 2;
  };
  return ENTRIES.filter(({ label, kind }) => {
    const searched = searchable(`${label} ${kind}`);
    return words.every((w) => searched.includes(w));
  })
    .toSorted((a, b) => rank(a) - rank(b))
    .slice(0, MOST_RESULTS);
}

const resultLink = ({ label, kind, target, tip, color }) =>
  `<a href="#${target}"${tip ? ` class="${color}" data-tip="${esc(tip)}"` : ''}>${esc(label)}<small>${esc(kind)}</small></a>`;

/** The / key jumps to the box, unless the player is typing somewhere. */
function focusOnSlash(box) {
  document.addEventListener('keydown', (e) => {
    const typing = /INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName);
    if (e.key !== '/' || typing) return;
    e.preventDefault();
    box.focus();
  });
}

export function initSearch() {
  const box = $('#search');
  const results = $('#results');
  let active = -1;

  const close = () => {
    hideTip();
    results.hidden = true;
    active = -1;
  };
  const clear = () => {
    box.value = '';
    close();
  };
  const show = () => {
    const text = searchable(box.value.trim());
    active = -1;
    if (!text) {
      close();
      return;
    }
    results.innerHTML = findEntries(text).map(resultLink).join('') || NO_MATCH;
    results.hidden = false;
  };
  const move = (step) => {
    const links = $$('a', results);
    if (!links.length) return;
    active = (active + step + links.length) % links.length;
    links.forEach((l, i) => l.classList.toggle('on', i === active));
    links[active].scrollIntoView({ block: 'nearest' });
    hideTip();
    if (links[active].dataset.tip) showTip(links[active]);
  };
  const KEYS = {
    Escape: clear,
    ArrowDown: () => move(1),
    ArrowUp: () => move(-1),
    Enter: () => $$('a', results)[Math.max(0, active)]?.click(),
  };

  box.addEventListener('input', show);
  box.addEventListener('keydown', (e) => {
    // The arrows would move the text cursor.
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') e.preventDefault();
    KEYS[e.key]?.();
  });
  results.addEventListener('click', (e) => {
    if (!e.target.closest('a')) return;
    clear();
    box.blur();
  });
  document.addEventListener('click', (e) => {
    if (!e.target.closest('.search')) close();
  });
  focusOnSlash(box);
}
