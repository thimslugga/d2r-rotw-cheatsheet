// Magic Find calculator: a total, the total of your gear, or the total you need.

import { $, esc, main } from '../dom.js';
import {
  groupedOptions,
  numberField,
  onFormInput,
  savedInputs,
  selectField,
  wholeNumber,
} from '../forms.js';
import { numberCell, options, row, table } from '../html.js';
import { drawMagicFindChart } from '../magic-find-chart.js';
import { SLOTS, gearFor } from '../magic-find-gear.js';
import { save } from '../state.js';

const MODES = [
  ['direct', 'I know my Magic Find'],
  ['gear', 'Add up my gear'],
  ['target', 'I want a certain effect'],
];
const QUALITIES = [
  ['unique', 'Unique'],
  ['set', 'Set'],
  ['rare', 'Rare'],
  ['magic', 'Magic'],
];
const ROLLS = [
  ['1', 'Best'],
  ['0', 'Worst'],
];
const KINDS = { u: 'Unique', s: 'Set', w: 'Runeword' };
// [field, label, item types that go there]
const RENAMED = {
  shield: ['shield', 'Shield or second weapon', 'shld', 'weap'],
  ring: ['ring1', 'Ring 1', 'ring'],
};
const WORN = [...SLOTS.map((slot) => RENAMED[slot[0]] || slot), ['ring2', 'Ring 2', 'ring']];
// [field, label, Magic Find each]
const SOCKETS = [
  ['topaz', 'Perfect Topaz in helm and armor', 24],
  ['ist', 'Ist in helm, armor and shield', 25],
  ['istWeapon', 'Ist in the weapon', 30],
];
const MOST_SOCKETS = 13;
const MOST = 2000;
const COLOSSAL = 35;
const STEP = 50;
const AMOUNTS = [50, 100, 150, 200, 250, 300, 400, 500, 600, 800, 1000];

const DEFAULTS = {
  mode: 'direct',
  mf: 300,
  merc: 0,
  level: 90,
  rolls: '1',
  charms: 0,
  colossal: 0,
  other: 0,
  wanted: 150,
  quality: 'unique',
  ...Object.fromEntries([...WORN, ...SOCKETS].map(([id]) => [id, ''])),
};

const gearOptions = (types, chosen) =>
  options([['', 'Something else']], chosen) +
  groupedOptions(
    types.flatMap(gearFor),
    (gear) => KINDS[gear.id[0]],
    (gear) => [gear.id, gear.name],
    chosen,
  );

function gearFields(inputs) {
  const field = (name, label, max) => numberField(name, label, { value: inputs[name] || 0, max });
  return [
    field('level', 'Your level', 99),
    selectField('rolls', 'Rolls', options(ROLLS, inputs.rolls)),
    ...WORN.map(([id, name, ...types]) => selectField(id, name, gearOptions(types, inputs[id]))),
    ...SOCKETS.map(([id, label]) => field(id, label, MOST_SOCKETS)),
    field('charms', 'Magic Find on charms', MOST),
    field('colossal', 'Colossal Jewel, the best one', COLOSSAL),
    field('other', 'Any other, such as jewels', MOST),
  ];
}

function modeFields(inputs) {
  if (inputs.mode === 'gear') return gearFields(inputs);
  if (inputs.mode === 'target')
    return [
      numberField('wanted', 'Effect I want, in %', { value: inputs.wanted, max: MOST }),
      selectField('quality', 'For', options(QUALITIES, inputs.quality)),
    ];
  return [numberField('mf', 'Your Magic Find', { value: inputs.mf, max: MOST })];
}

const formFields = (inputs) =>
  [
    selectField('mode', 'What do you want to do?', options(MODES, inputs.mode)),
    ...modeFields(inputs),
    inputs.mode !== 'target' &&
      numberField('merc', "Mercenary's Magic Find, if it kills", {
        value: inputs.merc,
        max: MOST,
      }),
  ]
    .filter(Boolean)
    .join('');

/** What each part of the gear adds, as [name, Magic Find]. */
function gearParts(inputs) {
  const level = wholeNumber(inputs.level, 1, 99);
  const roll = Number(inputs.rolls);
  const worn = WORN.map(([id, , ...types]) =>
    types.flatMap(gearFor).find((g) => g.id === inputs[id]),
  ).filter(Boolean);
  const names = worn.filter((g) => g.id.startsWith('s:')).map((g) => g.name);
  return [
    ...worn.map((g) => [g.name, LOOT.magicFindOf(g.lines, level)[roll]]),
    ...LOOT.activeBonuses(D2.sets, names, level).map((b) => [
      `${b.item || b.set}, ${b.pieces} items worn`,
      b.amount[roll],
    ]),
    ...SOCKETS.map(([id, label, each]) => [label, each * wholeNumber(inputs[id], 0, MOST_SOCKETS)]),
    ['Charms', wholeNumber(inputs.charms, 0, MOST)],
    ['Colossal Jewel', wholeNumber(inputs.colossal, 0, COLOSSAL)],
    ['Other', wholeNumber(inputs.other, 0, MOST)],
  ].filter(([, amount]) => amount);
}

const partsTable = (parts) =>
  parts.length
    ? `<h2>Where it comes from</h2>${table(
        ['Part', 'Magic Find'],
        parts.map(([name, amount]) => row([esc(name), numberCell(`${amount}%`)])),
      )}`
    : '<p>Choose your gear to add it up.</p>';

const times = (effect) => `${((100 + effect) / 100).toFixed(2)}x`;

const effectTable = (total) =>
  table(
    ['Quality', 'Magic Find that counts', 'Chance', `With ${STEP}% more`],
    QUALITIES.map(([id, name]) => {
      const now = LOOT.effective(total, id);
      return row([
        name,
        numberCell(`+${now}%`),
        numberCell(times(now)),
        numberCell(`+${LOOT.effective(total + STEP, id) - now}%`),
      ]);
    }),
  );

/** Your total, or the total you need. Null when no amount is enough. */
function totalOf(inputs) {
  if (inputs.mode === 'target')
    return LOOT.neededFor(wholeNumber(inputs.wanted, 0, MOST), inputs.quality);
  const own =
    inputs.mode === 'gear'
      ? gearParts(inputs).reduce((sum, [, amount]) => sum + amount, 0)
      : wholeNumber(inputs.mf, 0, MOST);
  return own + wholeNumber(inputs.merc, 0, MOST);
}

const totalResult = (inputs, total) =>
  `<p class="answer">${total}% Magic Find: uniques drop ${times(LOOT.effective(total, 'unique'))} as often as without any</p>${effectTable(total)}${inputs.mode === 'gear' ? partsTable(gearParts(inputs)) : ''}`;

function targetResult(inputs, needed) {
  const wanted = wholeNumber(inputs.wanted, 0, MOST);
  const [, name] = QUALITIES.find(([id]) => id === inputs.quality);
  if (needed === null)
    return `<p class="answer">No amount is enough</p><p>For ${name.toLowerCase()} items the effect stays below +${LOOT.LIMITS[inputs.quality]}%.</p>`;
  return `<p class="answer">You need ${needed}% Magic Find</p><p>That gives +${wanted}% for ${name.toLowerCase()} items.</p>${effectTable(needed)}`;
}

const quickTable = () =>
  table(
    ['Magic Find', ...QUALITIES.map(([, name]) => name)],
    AMOUNTS.map((amount) =>
      row([
        numberCell(`${amount}%`),
        ...QUALITIES.map(([id]) => {
          const effect = LOOT.effective(amount, id);
          return numberCell(`+${effect}% (${times(effect)})`);
        }),
      ]),
    ),
  );

export function magicFindPage() {
  const inputs = savedInputs('mf', DEFAULTS);
  main.innerHTML = `<h1>Magic Find calculator</h1><p>How much of your Magic Find counts for each quality. For items and their Magic Find see <a href="#mfgear">Magic Find gear</a>, and for single items see <a href="#odds">Drop odds</a>.</p><div class="form"></div><div id="list"></div>
    <h2>What your Magic Find is worth</h2><p>The marker is at your total. Point at the chart, or use the arrow keys, to read other amounts.</p><div class="chart"></div>
    <h2>Quick table</h2>${quickTable()}
    <h2>How it works</h2><p>Up to 10% counts in full. Above that, the effect is Magic Find x limit / (Magic Find + limit), rounded down. The limit is 250 for unique, 500 for set and 600 for rare items. Magic items have none. More always helps, a little less each time, and there are no breakpoints.</p><p>The effect multiplies the chance to pass the test. At 50% Magic Find uniques drop 1.41 times as often, which is far from a 41% chance of a unique. Bosses that already drop many uniques gain less, because the chance has an upper limit.</p><p>When your mercenary or a summon kills, its Magic Find and yours are added. When you kill, only yours counts. Only one Colossal Jewel counts at a time. For the myths about Magic Find and for Gold Find see <a href="#drops">Magic Find and drops</a>.</p>`;
  const form = $('.form');
  const draw = () => {
    const total = totalOf(inputs);
    $('#list').innerHTML = (inputs.mode === 'target' ? targetResult : totalResult)(inputs, total);
    drawMagicFindChart($('.chart'), total ?? 0);
    save();
  };
  const drawForm = () => {
    form.innerHTML = formFields(inputs);
    draw();
  };
  onFormInput(form, inputs, { drawForm, drawResults: draw });
  drawForm();
}
