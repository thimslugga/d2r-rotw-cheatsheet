// What each body armor looks like on each class: pieces of one large picture.

import { $, esc, main } from '../dom.js';
import { savedInputs } from '../forms.js';
import { blobUrl, itemArt, options, picture } from '../html.js';
import { save, state } from '../state.js';

// The columns of the picture are the armors, the first without one. Heights are in 2000ths of the
// picture, so they hold at any resolution.
const COLUMNS = 16;
const PICTURE_HEIGHT = 2000;
const FIGURE_HEIGHT = 210;
// Where the figures of each class start, from the top.
const CLASS_TOPS = {
  ama: 210,
  ass: 428,
  bar: 636,
  dru: 854,
  nec: 1074,
  pal: 1283,
  sor: 1507,
  war: 1722,
};
const CLASSES = Object.keys(CLASS_TOPS);
const ARMORS = [['No armor'], ...D2.armorLooks];
const DEFAULTS = { by: 'class', armor: 0 };

/** The place of one figure, as the CSS background position that shows it. */
function position(code, column) {
  const x = (100 * column) / (COLUMNS - 1);
  const y = (100 * CLASS_TOPS[code]) / (PICTURE_HEIGHT - FIGURE_HEIGHT);
  return `${x}% ${y.toFixed(3)}%`;
}

/** A figure with its names. A click goes to the other view of it. */
const card = ({ code, column, go, badge = '', names }) =>
  `<button type="button" class="look" data-go="${go}"><span class="figure" style="background-position:${position(code, column)}">${badge}</span><span class="names">${names}</span></button>`;

const armorNames = ([normal, ...better]) =>
  [`<b>${esc(normal)}</b>`, ...better.map(esc)].join('<br>');

const armorCards = (code) =>
  ARMORS.map((names, column) =>
    card({
      code,
      column,
      go: column,
      badge: picture(itemArt(names[0])),
      names: armorNames(names),
    }),
  ).join('');

const classCards = (column) =>
  CLASSES.map((code) =>
    card({ code, column, go: code, names: `<b>${D2.classNames[code]}</b>` }),
  ).join('');

const pressed = (yes) => `aria-pressed="${yes}"`;

const viewButtons = (by) =>
  [
    ['class', 'One class'],
    ['armor', 'One armor'],
  ]
    .map(
      ([id, label]) =>
        `<button type="button" data-by="${id}" ${pressed(id === by)}>${label}</button>`,
    )
    .join('');

const classButtons = (chosen) =>
  `<div class="classes" role="group" aria-label="Class">${CLASSES.map(
    (code) =>
      `<button type="button" data-cls="${code}" ${pressed(code === chosen)}>${D2.classNames[code]}</button>`,
  ).join('')}</div>`;

const armorField = (chosen) =>
  `<div class="bar"><label>Armor <select name="armor">${options(
    ARMORS.map((names, i) => [i, names.join(' / ')]),
    chosen,
  )}</select></label></div>`;

function draw(inputs) {
  const code = (state.inputs.cls ||= 'ama');
  const byClass = inputs.by === 'class';
  $('.seg', main).innerHTML = viewButtons(inputs.by);
  $('#choice').innerHTML = byClass ? classButtons(code) : armorField(inputs.armor);
  $('.looks').innerHTML = byClass ? armorCards(code) : classCards(inputs.armor);
  save();
}

/** What a click on a view button, class button or figure changes, or nothing. */
function apply(inputs, { by, cls, go }) {
  if (by) inputs.by = by;
  else if (cls) state.inputs.cls = cls;
  else if (inputs.by === 'class') Object.assign(inputs, { by: 'armor', armor: Number(go) });
  else {
    inputs.by = 'class';
    state.inputs.cls = go;
  }
}

export function looksPage() {
  const inputs = savedInputs('looks', DEFAULTS);
  const sheet = blobUrl('armor-looks');
  main.innerHTML = `<h1>Armor looks</h1><p>Pick a class to see every body armor on it, or an armor to compare the classes. Click a figure to switch between the two. The normal, exceptional and elite versions of an armor look the same.</p>
    <div id="looks"><div class="bar"><span class="seg" role="group" aria-label="Show"></span><a href="${sheet}" target="_blank">The whole picture</a></div>
    <div id="choice"></div><div class="looks" style="--sheet:url(${sheet})"></div></div>`;
  $('#looks').addEventListener('click', (e) => {
    const button = e.target.closest('button');
    if (!button) return;
    apply(inputs, button.dataset);
    draw(inputs);
  });
  $('#choice').addEventListener('change', (e) => {
    inputs.armor = Number(e.target.value);
    draw(inputs);
  });
  draw(inputs);
}
