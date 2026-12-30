// Chance to block calculator.

import { $, main } from '../dom.js';
import { numberField, onFormInput, savedInputs, selectField } from '../forms.js';
import { itemArt, options, sameLabels, withPicture } from '../html.js';
import { save } from '../state.js';

const DEFAULTS = { cls: 'pal', level: 90, shield: 'Monarch', bonus: 0, dex: 100 };
const SHIELDS = D2.bases.filter((b) => b.block);

const usableShields = (classCode) => SHIELDS.filter((b) => !b.cls || b.cls === classCode);

function formFields(inputs) {
  const shields = usableShields(inputs.cls).map((b) => b.name);
  return (
    selectField('cls', 'Class', options(Object.entries(D2.classNames), inputs.cls)) +
    numberField('level', 'Level', { value: inputs.level, min: 1, max: 99 }) +
    selectField('shield', 'Shield', options(sameLabels(shields), inputs.shield)) +
    numberField('bonus', 'Bonus block % (item, Holy Shield)', { value: inputs.bonus, max: 200 }) +
    numberField('dex', 'Dexterity', { value: inputs.dex, max: 999 })
  );
}

function drawResults(inputs) {
  const level = Math.min(99, Math.max(1, Number(inputs.level) || 1));
  const total =
    SHIELDS.find((b) => b.name === inputs.shield).block +
    D2.classes.find((c) => c.code === inputs.cls).block +
    (Number(inputs.bonus) || 0);
  const chance = COMBAT.shieldBlock(total, Number(inputs.dex) || 0, level);
  $('#list').innerHTML =
    `${withPicture(itemArt(inputs.shield), `<p class="answer">${chance}% chance to block now. You need ${COMBAT.dexterityForBlock(total, level)} Dexterity for 75%.</p>`)}<p>Shield block with class bonus: ${total}%.</p>`;
  save();
}

export function blockPage() {
  const inputs = savedInputs('block', DEFAULTS);
  main.innerHTML = `<h1>Chance to block calculator</h1><p>Chance = shield block x (Dexterity - 15) / (2 x level), up to 75%. It falls to a third while you run.</p><div class="form"></div><div id="list"></div>`;
  const form = $('.form');
  const draw = () => drawResults(inputs);
  const drawForm = () => {
    if (!usableShields(inputs.cls).some((b) => b.name === inputs.shield))
      inputs.shield = DEFAULTS.shield;
    form.innerHTML = formFields(inputs);
    draw();
  };
  onFormInput(form, inputs, { drawForm, drawResults: draw });
  drawForm();
}
