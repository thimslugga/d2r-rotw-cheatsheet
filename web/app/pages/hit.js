// Chance to hit calculator, against bosses, monsters and players.

import { $, main, num } from '../dom.js';
import {
  checkField,
  numberField,
  onFormInput,
  savedInputs,
  selectField,
  wholeNumber,
} from '../forms.js';
import { numberCell, options, row, table, withPicture } from '../html.js';
import { save } from '../state.js';

const DEFAULTS = {
  level: 90,
  ar: 5000,
  less: 0,
  ignore: false,
  target: 'Baal:2',
  kind: 'normal',
  defLevel: 85,
  defense: 1500,
  block: 0,
  running: false,
};
const OWN_TARGETS = [
  ['monster', 'Monster, own values'],
  ['player', 'Another player'],
];
const KINDS = [
  ['normal', 'Normal or minion'],
  ['unique', 'Champion or unique'],
  ['boss', 'Super unique or boss'],
];
const DIFFICULTIES = ['Normal', 'Nightmare', 'Hell'];
const HELL = 2;
// The bosses of the events, which exist in Hell only, are at this level.
const EVENT_LEVEL = 110;
const MOST = 999999;
const BEST_CHANCE = 95;
// Table rows: this many points above the current chance.
const STEPS = [1, 2, 3, 5, 10, 15, 20, 30];

const isOwnTarget = ({ target }) => OWN_TARGETS.some(([id]) => id === target);

/** The boss behind a target such as "Baal:2", or undefined. */
function chosenBoss({ target }) {
  const [name, difficulty] = target.split(':');
  const boss = D2.bosses.find((b) => b.name === name);
  return boss && { kind: 'boss', level: boss.level[difficulty], defense: boss.defense[difficulty] };
}

const bossOptions = (chosen) =>
  DIFFICULTIES.map((name, i) => {
    const bosses = D2.bosses.filter((b) => i === HELL || b.level[HELL] < EVENT_LEVEL);
    return `<optgroup label="${name}">${options(
      bosses.map((b) => [`${b.name}:${i}`, `${b.name} (${name})`]),
      chosen,
    )}</optgroup>`;
  }).join('');

function formFields(inputs) {
  const { target } = inputs;
  const field = (name, label, max) => numberField(name, label, { value: inputs[name], max });
  return [
    field('level', 'Your level', 99),
    field('ar', 'Your Attack Rating', MOST),
    field('less', '-% Target Defense', 100),
    selectField('target', 'Target', options(OWN_TARGETS, target) + bossOptions(target)),
    target === 'monster' && selectField('kind', 'Kind', options(KINDS, inputs.kind)),
    isOwnTarget(inputs) && field('defLevel', 'Their level', EVENT_LEVEL),
    isOwnTarget(inputs) && field('defense', 'Their defense', MOST),
    field('block', 'Their chance to block %', 75),
    checkField('ignore', "Ignore Target's Defense", inputs.ignore),
    target === 'player' &&
      checkField('running', 'Running, and you attack in melee', inputs.running),
  ]
    .filter(Boolean)
    .join('');
}

const attacker = (inputs) => ({
  level: wholeNumber(inputs.level, 1, 99),
  ar: wholeNumber(inputs.ar, 0, MOST),
  lessDefense: wholeNumber(inputs.less, 0, 100),
  ignoreDefense: inputs.ignore,
});

const defender = (inputs) =>
  chosenBoss(inputs) || {
    kind: inputs.target === 'player' ? 'player' : inputs.kind,
    level: wholeNumber(inputs.defLevel, 1, EVENT_LEVEL),
    defense: wholeNumber(inputs.defense, 0, MOST),
    running: inputs.running,
  };

/** Percent of attacks that hit and are not blocked. */
const landing = (chance, block) => `${Math.round(chance * (100 - block)) / 100}%`;

const notes = (inputs, { you, target, chance, block }) =>
  [
    chosenBoss(inputs) && `Level ${target.level}, ${num(target.defense)} defense.`,
    block && `${landing(chance, block)} get past the block too.`,
    you.lessDefense &&
      ['boss', 'player'].includes(target.kind) &&
      '-% Target Defense counts half against this target.',
    you.ignoreDefense &&
      target.kind !== 'normal' &&
      "Ignore Target's Defense does not work on this target.",
  ]
    .filter(Boolean)
    .join(' ');

function nextSteps({ you, target, chance, block }) {
  const steps = STEPS.map((more) => chance + more)
    .filter((c) => c <= BEST_CHANCE)
    .map((c) => [c, COMBAT.ratingFor(c, you, target)])
    .filter(([, rating]) => rating !== null);
  if (!steps.length)
    return chance < BEST_CHANCE
      ? '<p>More Attack Rating does not help here: their level is too far above yours.</p>'
      : '';
  return `<h2>To hit more often</h2>${table(
    ['Chance to hit', 'Attack Rating', 'More than now', ...(block ? ['After block'] : [])],
    steps.map(([c, rating]) =>
      row([
        numberCell(c + '%'),
        numberCell(num(rating)),
        numberCell('+' + num(rating - you.ar)),
        ...(block ? [numberCell(landing(c, block))] : []),
      ]),
    ),
  )}`;
}

function drawResults(inputs) {
  const you = attacker(inputs);
  const target = defender(inputs);
  const result = {
    you,
    target,
    chance: COMBAT.hitChance(you, target),
    block: COMBAT.blockChance(wholeNumber(inputs.block, 0, 75), target),
  };
  const text = notes(inputs, result);
  $('#list').innerHTML =
    `${withPicture(D2.itemArt[inputs.target.split(':')[0]], `<p class="answer">${result.chance}% chance to hit</p>`)}${text ? `<p>${text}</p>` : ''}${nextSteps(result)}`;
  save();
}

export function hitPage() {
  const inputs = savedInputs('hit', DEFAULTS);
  main.innerHTML = `<h1>Chance to hit calculator</h1><p>How often your attacks land, and how much Attack Rating the next steps cost. Use the Attack Rating on your character sheet for the skill you attack with.</p><div class="form"></div><div id="list"></div>
    <h2>How it works</h2><p>Chance = 2 x your level / (your level + their level) x Attack Rating / (Attack Rating + defense), rounded down at each step, from 5% to 95%. Spells, Smite, Guided Arrow, Lightning Fury and Lightning Bolt always hit.</p><p>To see how often another player hits you, enter their numbers as yours. More rules are on the <a href="#mechanics">Combat mechanics</a> page.</p>`;
  const form = $('.form');
  const draw = () => drawResults(inputs);
  const drawForm = () => {
    if (!isOwnTarget(inputs) && !chosenBoss(inputs)) inputs.target = DEFAULTS.target;
    form.innerHTML = formFields(inputs);
    draw();
  };
  onFormInput(form, inputs, { drawForm, drawResults: draw });
  drawForm();
}
