// Mana regeneration calculator.

import { $, main, num } from '../dom.js';
import { checkField, numberField, onFormInput, savedInputs, wholeNumber } from '../forms.js';
import { numberCell, row, table } from '../html.js';
import { save } from '../state.js';
import { manaGear } from './mana-gear.js';

const DEFAULTS = {
  mana: 1000,
  gear: 0,
  warmth: 1,
  meditation: 0,
  shrine: false,
  perKill: 0,
  kills: 30,
  cost: 20,
};
const MOST_MANA = 20000;
const MOST_BONUS = 2000;
const MOST_LEVEL = 60;
const POOLS = [100, 200, 400, 800, 1200, 1600, 2000, 3000];
const BONUSES = [0, 50, 100, 200, 300, 500, 700];
// The lowest level of Meditation on Insight.
const INSIGHT = 12;
// What a better item or a skill point could add, to compare them.
const changesFor = (you) => [
  ['100 more mana', { mana: 100 }],
  ['25% more Regenerate Mana', { gear: 25 }],
  ['One more level of Warmth', { warmth: 1 }],
  you.meditation
    ? ['One more level of Meditation', { meditation: 1 }]
    : [`Insight on your mercenary (Meditation ${INSIGHT})`, { meditation: INSIGHT }],
  ['2 more Mana after each Kill', { perKill: 2 }],
];
const { warmth: WARMTH, meditation: MEDITATION, shrine: SHRINE } = D2.manaRecovery;

const formFields = (inputs) => {
  const field = (name, label, max) => numberField(name, label, { value: inputs[name], max });
  return [
    field('mana', 'Your maximum mana', MOST_MANA),
    field('gear', 'Regenerate Mana on gear, in %', MOST_BONUS),
    field('warmth', 'Warmth level', MOST_LEVEL),
    field('meditation', 'Meditation level', MOST_LEVEL),
    field('perKill', 'Mana after each Kill', MOST_BONUS),
    field('kills', 'Your kills per minute', MOST_BONUS),
    field('cost', 'Mana cost of your skill', MOST_BONUS),
    checkField('shrine', 'Mana Recharge Shrine', inputs.shrine),
  ].join('');
};

const readInputs = (inputs) => ({
  mana: wholeNumber(inputs.mana, 0, MOST_MANA),
  gear: wholeNumber(inputs.gear, 0, MOST_BONUS),
  warmth: wholeNumber(inputs.warmth, 0, MOST_LEVEL),
  meditation: wholeNumber(inputs.meditation, 0, MOST_LEVEL),
  shrine: inputs.shrine,
  perKill: wholeNumber(inputs.perKill, 0, MOST_BONUS),
  kills: wholeNumber(inputs.kills, 0, MOST_BONUS),
  cost: wholeNumber(inputs.cost, 0, MOST_BONUS),
});

/** The parts of Regenerate Mana, as [name, percent]. */
const bonusParts = (you) => [
  ['Gear', you.gear],
  ['Warmth', MANA.skillBonus(WARMTH, you.warmth)],
  ['Meditation', MANA.skillBonus(MEDITATION, you.meditation)],
  ['Mana Recharge Shrine', you.shrine ? SHRINE : 0],
];

/** Mana per second, from regeneration and from kills. */
function income(you) {
  const bonus = bonusParts(you).reduce((sum, [, percent]) => sum + percent, 0);
  const regeneration = MANA.perSecond(you.mana, bonus);
  const kills = (you.perKill * you.kills) / 60;
  return { bonus, regeneration, kills, total: regeneration + kills };
}

const amount = (n) => (n < 100 ? n.toFixed(1) : num(Math.round(n)));

function summaryTable(you, now) {
  const lines = [
    ['Regenerate Mana in total', `${now.bonus}%`],
    ['Regeneration per second', amount(now.regeneration)],
    ['From empty to full', `${amount(MANA.secondsToFill(you.mana, now.bonus))} seconds`],
  ];
  if (you.perKill) lines.push(['From kills per second', amount(now.kills)]);
  if (you.cost && now.total)
    lines.push(['Casts per minute it pays for', amount((60 * now.total) / you.cost)]);
  return table(
    ['', 'You'],
    lines.map(([name, value]) => row([name, numberCell(value)])),
  );
}

const killsNote = (you, now) =>
  you.perKill
    ? `<p>Your kills bring back more than regeneration from ${num(Math.floor((60 * now.regeneration) / you.perKill) + 1)} kills per minute on.</p>`
    : '';

const partsTable = (you) =>
  table(
    ['Regenerate Mana from', 'Bonus'],
    bonusParts(you).map(([name, percent]) => row([name, numberCell(`${percent}%`)])),
  );

/** What each change would add, the most useful first. */
function changesTable(you, now) {
  const gains = changesFor(you)
    .map(([name, change]) => {
      const [[key, more]] = Object.entries(change);
      return [name, income({ ...you, [key]: you[key] + more }).total - now.total];
    })
    .toSorted((a, b) => b[1] - a[1]);
  return table(
    ['Change', 'Mana per second'],
    gains.map(([name, gain]) => row([name, numberCell(`+${gain.toFixed(2)}`)])),
  );
}

function drawResults(inputs) {
  const you = readInputs(inputs);
  const now = income(you);
  $('#list').innerHTML =
    `<p class="answer">${amount(now.total)} mana per second</p>${summaryTable(you, now)}${killsNote(you, now)}
    <div class="cols two"><section><h2>Your bonus</h2>${partsTable(you)}</section><section><h2>What would help most</h2>${changesTable(you, now)}</section></div>`;
  save();
}

const quickTable = () =>
  table(
    ['Mana', ...BONUSES.map((bonus) => `+${bonus}%`)],
    POOLS.map((mana) =>
      row([
        numberCell(num(mana)),
        ...BONUSES.map((bonus) => numberCell(amount(MANA.perSecond(mana, bonus)))),
      ]),
    ),
  );

export function manaPage() {
  const inputs = savedInputs('mana', DEFAULTS);
  const insight = [INSIGHT, 17].map((level) => MANA.skillBonus(MEDITATION, level)).join('-');
  main.innerHTML = `<h1>Mana regeneration calculator</h1><p>How fast your mana comes back, and what would speed it up. Use the maximum mana on your character sheet, and skill levels with all bonuses.</p><div class="form"></div><div id="list"></div>
    <h2>Quick table</h2><p>Mana per second for a pool and a total of Regenerate Mana.</p>${quickTable()}
    <h2>How it works</h2><ul><li>Without a bonus every class fills its mana in about 2 minutes, however large it is. A larger pool comes back faster per second.</li><li>Per second it is maximum mana x (100 + Regenerate Mana) / 12,000. The game rounds down 25 times a second, so small pools are a little slower.</li><li>All bonuses add up: gear, Warmth, Meditation and the shrine. Warmth gives ${WARMTH[0]}% at level 1 and ${WARMTH[1]}% for each level after that.</li><li>Insight on your mercenary gives you Meditation at level 12 to 17, which is ${insight}%. If a Paladin has the aura as well, only the higher level counts.</li><li>Early on, when your pool is small, Mana after each Kill brings more. Later a large pool with Regenerate Mana does.</li><li>Kills by summons, traps, Hydras, thorns and auras give no mana.</li></ul>
    ${manaGear()}`;
  const form = $('.form');
  const draw = () => drawResults(inputs);
  form.innerHTML = formFields(inputs);
  onFormInput(form, inputs, { drawForm: draw, drawResults: draw });
  draw();
}
