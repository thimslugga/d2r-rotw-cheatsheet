// The front page: breakpoints of one class, runes and the most used short tables.

import { $, $$, esc, main } from '../dom.js';
import { eventTime, runningEvents } from '../events.js';
import { icon, itemTable, link, row, rune, section, table, textTable } from '../html.js';
import { itemPicture } from '../ingredients.js';
import { save, state } from '../state.js';

const RAIL_KINDS = ['fcr', 'fhr', 'fbr'];

const eventNotices = () =>
  runningEvents()
    .map(
      (e) =>
        `<p id="event"><b>${esc(e.name)}.</b> Until ${eventTime(e.end)}: ${esc(e.text)} <a href="#holidays">The areas</a>. ${link(e.url, 'Blizzard')}</p>`,
    )
    .join('');

const railStep = ([value, frames], i, all) =>
  `<span style="--heat:${Math.round((100 * i) / Math.max(1, all.length - 1))}%">${value}<small>${frames} fr</small></span>`;

const rail = (r) =>
  `<div class="rail"><div>${esc(r.label)}</div><div class="steps">${r.points.map(railStep).join('')}</div></div>`;

const railGroup = (kind, classCode) => {
  const { title, rows } = D2.breakpoints[kind];
  return `<div><h3>${title}</h3>${rows
    .filter((r) => r.cls === classCode)
    .map(rail)
    .join('')}</div>`;
};

function drawRails() {
  const chosen = (state.inputs.cls ||= 'ama');
  $$('.classes button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.cls === chosen));
  $('#rails').innerHTML = RAIL_KINDS.map((kind) => railGroup(kind, chosen)).join('');
}

const classButtons = () =>
  Object.entries(D2.classNames)
    .map(([code, name]) => `<button data-cls="${code}">${name}</button>`)
    .join('');

const runeRibbon = () =>
  D2.runes
    .map(
      (r) =>
        `<span data-tip="r:${r.name}" tabindex="0">${icon('rune-' + r.name.toLowerCase())}${r.name}</span>`,
    )
    .join('');

const runeUpgrades = () =>
  table(
    ['Combine', 'Get'],
    D2.runes
      .filter((r) => r.up)
      .map((r) =>
        row([
          `${r.up.count} ${rune(r.name)}${r.up.gem ? ' + ' + itemPicture(r.up.gem) + ' ' + esc(r.up.gem) : ''}`,
          rune(r.up.to),
        ]),
      ),
  );

const countessBest = () =>
  table(
    ['Difficulty', 'Rune'],
    [
      ['Normal', 'Ral'],
      ['Nightmare', 'Io'],
      ['Hell', 'Ist'],
    ].map(([difficulty, name]) => row([difficulty, rune(name)])),
  );

const hellforgeRange = (rows) =>
  table(
    ['Difficulty', 'Range'],
    rows.map(([difficulty, range]) =>
      row([
        difficulty,
        range
          .split(' to ')
          .map((name) => rune(name))
          .join(' to '),
      ]),
    ),
  );

export function quickPage() {
  const { pandemonium, hellforge } = D2.farming;
  main.innerHTML = `<h1>Quick reference</h1>
    <p>Reign of the Warlock, patch ${D2.season.patch}, Ladder Season ${D2.season.ladder}. <a href="#changelog">What changed</a></p>${eventNotices()}
    <h2>Your breakpoints</h2><div class="classes" role="group" aria-label="Class">${classButtons()}</div>
    <div class="rails" id="rails"></div><p class="dim">Percent needed, with frames (fr) below. 25 frames are one second. <a href="#breakpoints">Mercenaries and your own values</a></p>
    <h2>Runes</h2><div class="ribbon">${runeRibbon()}</div>
    <div class="cols">
    ${section('Rune upgrades', runeUpgrades())}
    ${section('Keys and organs', itemTable(pandemonium.keys, ['Kill', 'In', 'Get']) + itemTable(pandemonium.organs, ['Portal', 'Boss', 'Get']))}
    ${section('Hellforge runes', hellforgeRange(hellforge))}
    ${section('Countess, best rune', countessBest())}
    ${section('Tal Rasha tomb symbols', '<p>Left to right: circle, crescent, square, star, chevrons, triangle, two circles. The quest log shows yours.</p>')}
    ${section('Offline /players', '<p>1 for quests and the Countess, 3 for Magic Find, 8 for experience.</p>')}
    ${section('Best places to level', textTable(D2.leveling.power, ['Level', 'Where']))}
    </div>`;
  $('.classes').addEventListener('click', (e) => {
    const code = e.target.dataset.cls;
    if (!code) return;
    state.inputs.cls = code;
    save();
    drawRails();
  });
  drawRails();
}
