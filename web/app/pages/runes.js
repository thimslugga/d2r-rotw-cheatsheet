// Runes: how many the player owns, and what each one does in a socket.

import { $, esc, main } from '../dom.js';
import { colorDamage, icon, numberCell, row, rune, table } from '../html.js';
import { owned, setOwned } from '../rune-stash.js';
import { save, state } from '../state.js';

// No runeword takes more than six runes.
const ENOUGH = 6;

const runeButtons = (r) => {
  const count = owned(r.name);
  return `<div class="${count ? 'have' : ''}"><button class="add" data-tip="r:${r.name}" data-rune="${r.name}" data-by="1" aria-label="Add ${r.name}, ${count} owned">${icon('rune-' + r.name.toLowerCase())}${r.name}</button><button data-rune="${r.name}" data-by="-1" class="less" aria-label="Remove ${r.name}"${count ? '' : ' disabled'}>-</button><span class="count">${count}</span></div>`;
};

const upgradeCell = ({ up }) =>
  up ? `<td class="nw">${up.count}x${up.gem ? ' + ' + esc(up.gem) : ''} = ${up.to}</td>` : '-';

const socketRow = (r, i) =>
  row([
    `<td class="nw">${rune(r.name)} <span class="dim">${i + 1}</span></td>`,
    numberCell(r.level),
    ...['weapon', 'helm', 'shield'].map((slot) => r[slot].map(colorDamage).join('<br>')),
    r.countess || '-',
    `<td class="nw">${r.chest || '-'}</td>`,
    upgradeCell(r),
  ]);

const socketTable = () =>
  table(
    ['Rune', 'Level', 'Weapon', 'Armor and helm', 'Shield', 'Countess', 'Chests from', 'Upgrade'],
    D2.runes.map(socketRow),
    true,
  );

export function runesPage() {
  main.innerHTML = `<h1>Runes</h1><p>Click a rune to add one you own. <a href="#runewords">Runewords</a> then shows what you can make. Counts stay in this browser.</p>
    <div class="bar"><button id="none">Clear all</button><button id="all">Own every rune</button></div><div class="runes"></div>
    <h2>Runes in sockets</h2><div id="list">${socketTable()}</div>`;
  const grid = $('.runes');
  const draw = () => {
    grid.innerHTML = D2.runes.map(runeButtons).join('');
  };
  const saveAndDraw = () => {
    save();
    draw();
  };
  grid.addEventListener('click', (e) => {
    const button = e.target.closest('button');
    if (!button) return;
    const { rune: name, by } = button.dataset;
    setOwned(name, owned(name) + Number(by));
    saveAndDraw();
    $(`button[data-rune="${name}"][data-by="${by}"]:not(:disabled)`, grid)?.focus();
  });
  $('#none').addEventListener('click', () => {
    state.runes = {};
    saveAndDraw();
  });
  $('#all').addEventListener('click', () => {
    D2.runes.forEach((r) => setOwned(r.name, Math.max(ENOUGH, owned(r.name))));
    saveAndDraw();
  });
  draw();
}
