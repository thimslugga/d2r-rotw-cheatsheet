// Item defense calculator: the defense range of an armor, upgraded and ethereal.

import { $, esc, main, num } from '../dom.js';
import { groupedOptions, numberField, onFormInput, savedInputs, selectField } from '../forms.js';
import { numberCell, options, row, table, tag, withPicture } from '../html.js';
import { save } from '../state.js';

const DEFAULTS = {
  item: 'u:Shaftstop',
  code: 'uui',
  clvl: 90,
  superior: 0,
  edLo: 0,
  edHi: 0,
  flatLo: 0,
  flatHi: 0,
};
const CUSTOM = 'custom';
// Which columns the table has: not ethereal, ethereal.
const VERSIONS = { can: [false, true], never: [false], always: [true] };

const ARMOR = D2.bases.filter((b) => b.def);
const baseByCode = (code) => D2.bases.find((b) => b.code === code);

const uniques = D2.uniques
  .filter((u) => u.def)
  .map((u) => ({
    id: 'u:' + u.name,
    label: u.name,
    art: u.art,
    kind: 'Uniques',
    code: u.code,
    def: u.def,
    tag: u.tag,
  }));
const setItems = D2.sets
  .flatMap((s) => s.items)
  .filter((i) => i.def)
  .map((i) => ({
    id: 's:' + i.name,
    label: i.name,
    art: i.art,
    kind: 'Set items',
    code: i.code,
    def: { ...i.def, eth: 'never' },
    tag: i.tag,
  }));
const runewords = D2.runewords.flatMap((r) =>
  r.variants
    .filter((v) => v.def)
    .map((v) => ({
      id: `r:${r.name}:${v.on}`,
      label: r.variants.length > 1 ? `${r.name} (${v.on})` : r.name,
      kind: 'Runewords',
      types: v.types,
      runes: r.runes.length,
      def: v.def,
    })),
);
const DEFENDERS = [...uniques, ...setItems, ...runewords];

const isCustom = (inputs) => inputs.item === CUSTOM;
const chosenItem = (inputs) => DEFENDERS.find((d) => d.id === inputs.item);
const amount = (inputs, name) => Math.max(0, Number(inputs[name]) || 0);
const rangeText = ([low, high], joiner = '-') => (low === high ? low : `${low}${joiner}${high}`);

/** The bases the player can choose from: none when the item has a fixed one. */
function baseChoices(inputs) {
  if (isCustom(inputs)) return ARMOR;
  const { types, runes } = chosenItem(inputs);
  if (!types) return [];
  return ARMOR.filter((b) => b.sockets[2] >= runes && types.some((t) => b.is.includes(t)));
}

/** Drop choices that no longer exist, or do not go together. */
function repair(inputs) {
  if (!isCustom(inputs) && !chosenItem(inputs)) inputs.item = DEFAULTS.item;
  const bases = baseChoices(inputs);
  if (bases.length && !bases.some((b) => b.code === inputs.code))
    inputs.code = bases.reduce((a, b) => (b.def[1] > a.def[1] ? b : a)).code;
}

function formFields(inputs) {
  const item = chosenItem(inputs);
  const bases = baseChoices(inputs);
  const field = (name, label, max) => numberField(name, label, { value: inputs[name], max });
  const items =
    options([[CUSTOM, 'Any armor, own values']], inputs.item) +
    groupedOptions(
      DEFENDERS,
      (d) => d.kind,
      (d) => [d.id, d.label],
      inputs.item,
    );
  const baseOptions = groupedOptions(
    bases,
    (b) => b.kind,
    (b) => [b.code, `${b.name} (${b.def.join('-')})`],
    inputs.code,
  );
  const ownValues =
    field('edLo', 'Enhanced Defense %, low', 500) +
    field('edHi', 'Enhanced Defense %, high', 500) +
    field('flatLo', 'Flat defense, low', 2000) +
    field('flatHi', 'Flat defense, high', 2000);
  return `${selectField('item', 'Item', items)}
    ${bases.length ? selectField('code', 'Base', baseOptions) : ''}
    ${item?.types ? field('superior', 'Superior Enhanced Defense %', 15) : ''}${isCustom(inputs) ? ownValues : ''}${item?.def.perLevel[1] ? field('clvl', 'Your level', 99) : ''}`;
}

function ownBonuses(inputs) {
  const range = (a, b) => [amount(inputs, a), amount(inputs, b)].toSorted((x, y) => x - y);
  return {
    ed: range('edLo', 'edHi'),
    flat: range('flatLo', 'flatHi'),
    perLevel: [0, 0],
    eth: 'can',
  };
}

/** The bases to show, first the item's own, with its bonuses and how its base defense rolls. */
function defenseSetup(inputs) {
  const item = chosenItem(inputs);
  const base = baseByCode(item?.code || inputs.code);
  if (item?.types) {
    const superior = amount(inputs, 'superior');
    const bonuses = { ...item.def, ed: item.def.ed.map((v) => v + superior) };
    return { item, bonuses, bases: [base], raised: superior > 0, origin: 'Made' };
  }
  const bonuses = item ? item.def : ownBonuses(inputs);
  return {
    item,
    bonuses,
    bases: [base, ...base.up.map(baseByCode).filter(Boolean)],
    raised: bonuses.ed[1] > 0,
    origin: item ? 'Found' : 'Made',
  };
}

function defenseTable({ item, bonuses, bases, raised, origin }, clvl) {
  const versions = VERSIONS[bonuses.eth];
  const defenseCell = (base, isFirst, ethereal) => {
    // Only the base the item was found on starts from the raised maximum.
    const range = ITEMS.defense(base, bonuses, { raised: isFirst && raised, ethereal, clvl });
    return numberCell(rangeText(range.map(num)));
  };
  return table(
    [
      '',
      'Base',
      'Base defense',
      ...versions.map((ethereal) => (ethereal ? 'Ethereal' : 'Not ethereal')),
    ],
    bases.map((base, i) =>
      row([
        i ? 'Upgraded' : origin,
        withPicture((!i && item?.art) || base.art, `<b>${esc(base.name)}</b>`),
        numberCell(base.def.join('-')),
        ...versions.map((ethereal) => defenseCell(base, i === 0, ethereal)),
      ]),
    ),
  );
}

function bonusText({ item, bonuses }) {
  const { ed, flat, perLevel, eth } = bonuses;
  const owner = item?.kind === 'Set items' ? 'Set' : 'Indestructible';
  return `<p>Enhanced Defense ${rangeText(ed)}%, flat defense ${rangeText(flat, ' to ')}${perLevel[1] ? `, plus ${perLevel[1] / 8} per level` : ''}.${eth === 'never' ? ` ${owner} items are never ethereal.` : ''}${tag(item?.tag)}</p>`;
}

function drawResults(inputs) {
  const setup = defenseSetup(inputs);
  const clvl = Math.min(99, amount(inputs, 'clvl') || 1);
  $('#list').innerHTML = `${defenseTable(setup, clvl)}
    ${bonusText(setup)}`;
  save();
}

export function defensePage() {
  const inputs = savedInputs('defense', DEFAULTS);
  main.innerHTML = `<h1>Item defense calculator</h1><p>Defense range of a unique, set item, runeword or your own armor, with upgraded and ethereal versions.</p><div class="form"></div><div id="list"></div>
    <h2>How it works</h2><p>Found items with an Enhanced Defense roll always have the best base defense plus 1. Upgrading in the cube rolls the new base normally. Ethereal multiplies the base by 1.5 before Enhanced Defense. Flat defense is added last.</p><p class="dim">Dexterity, skills, and set bonuses for wearing several pieces are not included.</p>`;
  const form = $('.form');
  const draw = () => drawResults(inputs);
  const drawForm = () => {
    repair(inputs);
    form.innerHTML = formFields(inputs);
    draw();
  };
  onFormInput(form, inputs, { drawForm, drawResults: draw });
  drawForm();
}
