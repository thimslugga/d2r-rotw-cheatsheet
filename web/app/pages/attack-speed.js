// Attack speed calculator: every breakpoint of one setup.

import { $, main } from '../dom.js';
import {
  checkField,
  groupedOptions,
  numberField,
  onFormInput,
  savedInputs,
  selectField,
} from '../forms.js';
import { numberCell, options, sameLabels, table } from '../html.js';
import { save } from '../state.js';

const DEFAULTS = {
  cls: 'pal',
  form: 'human',
  skill: 'Zeal',
  weapon: 'Phase Blade',
  offhand: '',
  gearIAS: 0,
  weaponIAS: 0,
  offhandIAS: 0,
  vary: 'gearIAS',
};
const LEVELS = [
  ['fanaticism', 'Fanaticism'],
  ['burst', 'Burst of Speed'],
  ['werewolf', 'Werewolf'],
  ['maul', 'Maul'],
  ['frenzy', 'Frenzy'],
  ['purge', 'Hex: Purge'],
  ['cleave', 'Cleave'],
  ['mirrored', 'Mirrored Blades'],
  ['holyFreeze', 'Enemy Holy Freeze'],
];
const FLAGS = [
  ['markOfBear', 'Mark of the Bear'],
  ['decrepify', 'Decrepify'],
  ['chilled', 'Chilled'],
  ['lethargy', 'Sigil: Lethargy (PvP)'],
  ['oneHanded', 'Two-handed sword in one hand'],
];
const MERCS = {
  a1: 'Act 1 Rogue',
  a2: 'Act 2 Guard',
  a5b: 'Act 5 Barbarian (Bash)',
  a5f: 'Act 5 Barbarian (Frenzy)',
};
const FORM_NAMES = { human: 'Human', bear: 'Werebear', wolf: 'Werewolf' };

const speedType = (b) => {
  if (b.is.includes('jave')) return 'jave';
  return b.is.includes('spea') ? 'spea' : b.type;
};
const WEAPONS = D2.bases
  .filter((b) => b.slot === 'weapons')
  .map((b) => ({
    name: b.name,
    wsm: b.wsm,
    wc: b.type === 'swor' && b.wc2 === '2hs' ? '2hs' : b.wc,
    type: speedType(b),
    kind: b.kind,
    cls: b.cls,
    thrown: Boolean(b.throw),
  }))
  .toSorted((a, b) => a.name.localeCompare(b.name));
const weaponByName = (name) => WEAPONS.find((w) => w.name === name);

const numeric = (value) => Number(value) || 0;
/** The value if the list has it, otherwise the first of the list. */
const keepOrFirst = (list, value) => (list.includes(value) ? value : list[0]);
const names = (weapons) => weapons.map((w) => w.name);

// Buffs that need a certain class, form, skill or weapon. The rest always apply.
const CONDITIONS = {
  werewolf: (s) => s.form === 'wolf',
  maul: (s) => s.form === 'bear' && s.cls === 'dru',
  frenzy: (s) => ['bar', 'a5f'].includes(s.cls),
  purge: (s) => s.cls === 'war',
  cleave: (s) => s.skill === 'Cleave',
  mirrored: (s) => s.skill === 'Mirrored Blades',
  markOfBear: (s) => IAS.isPlayer(s.cls),
  oneHanded: (s) => s.cls === 'bar' && weaponByName(s.weapon)?.wc === '2hs',
};
const applies = (buff, inputs) => CONDITIONS[buff]?.(inputs) ?? true;

const offhandChoices = ({ cls, skill }) =>
  WEAPONS.filter((w) =>
    cls === 'a5f' ? IAS.canUse(cls, skill, w) : IAS.canUse(cls, skill, w, true),
  );

/** What the player can choose from. Choices that no longer fit change to the first that does. */
function repairedChoices(inputs) {
  const { cls } = inputs;
  const forms = IAS.formsFor(cls);
  inputs.form = keepOrFirst(forms, inputs.form);
  const skills = IAS.skillsFor(cls, inputs.form);
  inputs.skill = keepOrFirst(skills, inputs.skill);

  const mains = WEAPONS.filter((w) => IAS.canUse(cls, inputs.skill, w));
  const unarmed = IAS.isPlayer(cls) && IAS.canUse(cls, inputs.skill, IAS.UNARMED);
  inputs.weapon = keepOrFirst([...(unarmed ? ['Unarmed'] : []), ...names(mains)], inputs.weapon);

  const weapon = weaponByName(inputs.weapon) || IAS.UNARMED;
  const dual = IAS.allowsOffhand(cls, inputs.skill, inputs.form, weapon);
  const offhands = dual ? offhandChoices(inputs) : [];
  const needsOffhand = IAS.needsOffhand(inputs.skill);
  inputs.offhand = dual
    ? keepOrFirst([...(needsOffhand ? [] : ['']), ...names(offhands)], inputs.offhand)
    : '';

  const varied = Object.entries(IAS.VARIABLES).filter(([name]) =>
    name === 'offhandIAS' ? inputs.offhand : applies(name, inputs),
  );
  inputs.vary = keepOrFirst(
    varied.map(([name]) => name),
    inputs.vary,
  );
  return { forms, skills, mains, unarmed, dual, offhands, needsOffhand, varied };
}

const weaponOptions = (weapons, chosen) =>
  groupedOptions(
    weapons.toSorted((a, b) => a.kind.localeCompare(b.kind)),
    (w) => w.kind,
    (w) => [w.name, `${w.name} [${w.wsm}]`],
    chosen,
  );

function setupFields(inputs, choices) {
  const { forms, skills, mains, unarmed, dual, offhands, needsOffhand } = choices;
  const characters = [...Object.entries(D2.classNames), ...Object.entries(MERCS)];
  const bareHands = unarmed ? options(sameLabels(['Unarmed']), inputs.weapon) : '';
  const noOffhand = needsOffhand ? '' : options([['', 'None']], inputs.offhand);
  return [
    selectField('cls', 'Character', options(characters, inputs.cls)),
    IAS.isPlayer(inputs.cls) &&
      selectField(
        'form',
        'Form',
        options(
          forms.map((f) => [f, FORM_NAMES[f]]),
          inputs.form,
        ),
      ),
    selectField('skill', 'Skill', options(sameLabels(skills), inputs.skill)),
    selectField('weapon', 'Weapon [WSM]', bareHands + weaponOptions(mains, inputs.weapon)),
    dual &&
      selectField('offhand', 'Off hand [WSM]', noOffhand + weaponOptions(offhands, inputs.offhand)),
  ];
}

function speedFields(inputs, { varied }) {
  const field = (name, label, max) =>
    numberField(name, label, { value: numeric(inputs[name]), max });
  const active = ([buff]) => applies(buff, inputs);
  return [
    field('gearIAS', 'IAS on gear', 400),
    field('weaponIAS', 'IAS on weapon', 120),
    inputs.offhand && field('offhandIAS', 'IAS on off hand', 120),
    ...LEVELS.filter(active).map(([buff, label]) => field(buff, `${label} level`, 60)),
    field('slow', 'Slowed by %', 50),
    selectField(
      'vary',
      'Table shows',
      options(
        varied.map(([name, v]) => [name, v.label]),
        inputs.vary,
      ),
    ),
    ...FLAGS.filter(active).map(([buff, label]) => checkField(buff, label, inputs[buff])),
  ];
}

const activeBuffs = (inputs) =>
  Object.fromEntries(
    [...LEVELS, ...FLAGS, ['slow']]
      .filter(([buff]) => applies(buff, inputs))
      .map(([buff]) => [
        buff,
        typeof inputs[buff] === 'boolean' ? inputs[buff] : numeric(inputs[buff]),
      ]),
  );

const speedSetup = (inputs) => ({
  cls: inputs.cls,
  form: inputs.form,
  skill: inputs.skill,
  weapon: weaponByName(inputs.weapon) || IAS.UNARMED,
  offhand: weaponByName(inputs.offhand) || null,
  oneHanded: applies('oneHanded', inputs) && inputs.oneHanded,
  gearIAS: numeric(inputs.gearIAS),
  weaponIAS: numeric(inputs.weaponIAS),
  offhandIAS: numeric(inputs.offhandIAS),
  buffs: activeBuffs(inputs),
});

function speedTable({ title, now: current, rows }, entered, label) {
  const at = rows.filter((r) => r.value <= entered).length - 1;
  const next = rows[at + 1];
  const perSecond = (hits) => IAS.perSecond(hits).toFixed(2);
  const advice = next
    ? `Next breakpoint at ${next.value} (${label}), ${next.value - entered} more.`
    : 'This is the fastest you can reach by this route.';
  const speedRow = (r, i) =>
    `<tr${i === at ? ' class="hit"' : ''}>${numberCell(r.value)}<td>${IAS.format(r.hits)}</td>${numberCell(perSecond(r.hits))}</tr>`;
  return `<section>${title ? `<h2>${title}</h2>` : ''}<p class="answer">${IAS.format(current)} frames, ${perSecond(current)} hits per second</p><p>${advice}</p>${table(
    [label, 'Frames per hit', 'Hits per second'],
    rows.map(speedRow),
  )}</section>`;
}

function drawResults(inputs) {
  const { label } = IAS.VARIABLES[inputs.vary];
  const entered = numeric(inputs[inputs.vary]);
  $('#list').innerHTML = `<div class="cols">${IAS.tables(speedSetup(inputs), inputs.vary)
    .map((t) => speedTable(t, entered, label))
    .join('')}</div>`;
  save();
}

export function attackSpeedPage() {
  const inputs = savedInputs('ias', DEFAULTS);
  main.innerHTML = `<h1>Attack speed calculator</h1><p>Pick a setup to see every breakpoint. The marked row is where you are now.</p><div class="form" id="ias"></div><div id="list"></div>
    <h2>How it works</h2><p>Item IAS has diminishing returns: EIAS = 120 x IAS / (120 + IAS). Skills and slows count in full, and WSM is subtracted. The sum is capped at +75, or +150 in wereform.</p>
    <p>Shared stats: Frenzy, Double Swing, Double Throw and Dragon Claw average the speed and IAS of both weapons. Whirlwind hits on frames 4 and 8, then at the speed shown.</p>
    <p class="dim">Tested against Warren1001's calculator (v1.2.6). A Warlock's one-handed use of a two-handed weapon has no separate published timing, so it uses the two-handed animation.</p>`;
  const form = $('#ias');
  const draw = () => drawResults(inputs);
  const drawForm = () => {
    const choices = repairedChoices(inputs);
    form.innerHTML = [...setupFields(inputs, choices), ...speedFields(inputs, choices)]
      .filter(Boolean)
      .join('');
    draw();
  };
  onFormInput(form, inputs, { drawForm, drawResults: draw });
  drawForm();
}
