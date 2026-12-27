// Form fields of the calculators, and the inputs they remember.

import { $, esc } from './dom.js';
import { options } from './html.js';
import { state } from './state.js';

/** The inputs of one calculator, kept between visits. Missing ones get their default. */
export function savedInputs(key, defaults) {
  const inputs = (state.inputs[key] ||= {});
  for (const name in defaults) inputs[name] ??= defaults[name];
  return inputs;
}

export const fieldValue = (field) => (field.type === 'checkbox' ? field.checked : field.value);

/** Any text or number as a whole number between low and high. */
export const wholeNumber = (value, low, high) =>
  Math.min(high, Math.max(low, Math.floor(Number(value) || 0)));

export const numberField = (name, label, { value, min = 0, max }) =>
  `<label>${label}<input name="${name}" type="number" min="${min}" max="${max}" value="${esc(value)}"></label>`;

export const selectField = (name, label, choices) =>
  `<label>${label}<select name="${name}">${choices}</select></label>`;

export const checkField = (name, label, checked) =>
  `<label class="check"><input name="${name}" type="checkbox"${checked ? ' checked' : ''}> ${label}</label>`;

/** Options under one heading per group. toOption returns [value, label]. */
export const groupedOptions = (list, groupOf, toOption, chosen) =>
  [...new Set(list.map(groupOf))]
    .map(
      (group) =>
        `<optgroup label="${esc(group)}">${options(
          list.filter((x) => groupOf(x) === group).map(toOption),
          chosen,
        )}</optgroup>`,
    )
    .join('');

/** Save each changed field. A changed select redraws the form too, and keeps the focus. */
export function onFormInput(form, inputs, { drawForm, drawResults }) {
  form.addEventListener('input', (e) => {
    const field = e.target;
    inputs[field.name] = fieldValue(field);
    if (field.tagName !== 'SELECT') {
      drawResults();
      return;
    }
    drawForm();
    $(`[name=${field.name}]`, form).focus();
  });
}
