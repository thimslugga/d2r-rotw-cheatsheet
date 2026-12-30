// Staff mod calculator: how often an item has the wanted bonuses to single skills.

import { $, esc, main, num } from '../dom.js';
import { numberField, onFormInput, savedInputs, selectField, wholeNumber } from '../forms.js';
import { numberCell, options, row, table } from '../html.js';
import { save } from '../state.js';

const DEFAULTS = {
  type: 'wand',
  ilvl: 85,
  skill1: '',
  least1: '3',
  skill2: '',
  least2: '1',
  skill3: '',
  least3: '1',
};
const PLACES = [1, 2, 3];
const LEAST = [
  ['1', '+1 or more'],
  ['2', '+2 or more'],
  ['3', '+3'],
];
const BONUSES = LEAST.map(([bonus]) => Number(bonus));

const oneIn = (chance) => (chance ? `1 in ${num(Math.max(1, Math.round(1 / chance)))}` : 'never');
const chosenType = (inputs) => D2.staffMods.find((t) => t.type === inputs.type);

/** The skills this item can have, as [position, name]. */
const possible = ({ skills }) =>
  skills.map(([name, fits], i) => [i, name, fits]).filter(([, , fits]) => fits);

/** The wanted skills, as [position, lowest bonus], each once. */
function wantedSkills(inputs) {
  const wanted = new Map();
  for (const place of PLACES) {
    const skill = inputs[`skill${place}`];
    if (skill !== '') wanted.set(Number(skill), Number(inputs[`least${place}`]));
  }
  return [...wanted];
}

function answer(setup, wanted, { skills, name }) {
  if (!wanted.length) return '<p>Choose a skill above, or read the odds of each one below.</p>';
  const text = wanted
    .map(([skill, least]) => `+${least}${least < 3 ? ' or more' : ''} to ${esc(skills[skill][0])}`)
    .join(', ');
  return `<p class="answer">${oneIn(ITEMS.staffChance({ ...setup, wanted }))}</p><p>${esc(name)} of item level ${setup.ilvl} with ${text}. Other skills can be on it as well.</p>`;
}

/** The skills this item level can give, the most likely first. */
const oddsTable = (setup, type) =>
  table(
    ['Skill', ...LEAST.map(([, label]) => label)],
    possible(type)
      .map(([skill, name]) => [
        name,
        BONUSES.map((least) => ITEMS.staffChance({ ...setup, wanted: [[skill, least]] })),
      ])
      .filter(([, [any]]) => any)
      .toSorted((a, b) => b[1][0] - a[1][0])
      .map(([name, chances]) =>
        row([esc(name), ...chances.map((chance) => numberCell(oneIn(chance)))]),
      ),
  );

function drawResults(inputs) {
  const type = chosenType(inputs);
  const setup = {
    fitting: type.skills.map(([, fits]) => Boolean(fits)),
    ilvl: wholeNumber(inputs.ilvl, 1, 99),
  };
  $('#list').innerHTML =
    `${answer(setup, wantedSkills(inputs), type)}<h2>Each skill</h2><p>Skills that are not in the list cannot come up at this item level.</p>${oddsTable(setup, type)}`;
  save();
}

function formFields(inputs) {
  const type = chosenType(inputs);
  const skills = possible(type);
  for (const place of PLACES)
    if (!skills.some(([i]) => String(i) === inputs[`skill${place}`])) inputs[`skill${place}`] = '';
  return [
    selectField(
      'type',
      'Item',
      options(
        D2.staffMods.map((t) => [t.type, `${t.name} (${D2.classNames[t.cls]})`]),
        inputs.type,
      ),
    ),
    numberField('ilvl', 'Item level', { value: inputs.ilvl, min: 1, max: 99 }),
    ...PLACES.flatMap((place) => [
      selectField(
        `skill${place}`,
        `Skill ${place}`,
        options([['', 'Any'], ...skills], inputs[`skill${place}`]),
      ),
      selectField(`least${place}`, 'Bonus', options(LEAST, inputs[`least${place}`])),
    ]),
  ].join('');
}

export function staffModsPage() {
  const inputs = savedInputs('staffmods', DEFAULTS);
  main.innerHTML = `<h1>Staff mod calculator</h1><p>Staff mods are bonuses to single skills, such as +3 to Bone Spear on a wand. White, magic and rare items can all have them. Set and unique items cannot, apart from their own stats.</p><div class="form"></div><div id="list"></div>
    <h2>How it works</h2><ul><li>31% of items have none, 40% have one skill, 20% have two and 9% have three.</li><li>Each is +1 (60%), +2 (30%) or +3 (10%).</li><li>Which skills are likely depends on the item level. From level 37 on, half of them are skills for character level 24, and one in five is a skill for level 30. Skills for level 1 and 6 no longer come up then.</li><li>Skills for level 30 need an item of level 37. The game goes by the position of a skill in its list. The Warlock's list is not in order of level, and the Barbarian's is a little off, so use the table for them.</li><li>Some skills need a certain kind of item, so a scepter never has Smite.</li></ul><p>Magic and rare affixes are separate. Their odds are in the <a href="#affixes">affix calculator</a>.</p>`;
  const form = $('.form');
  const draw = () => drawResults(inputs);
  const drawForm = () => {
    form.innerHTML = formFields(inputs);
    draw();
  };
  onFormInput(form, inputs, { drawForm, drawResults: draw });
  drawForm();
}
