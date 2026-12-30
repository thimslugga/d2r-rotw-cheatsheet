// Affix calculator: what a magic, rare or crafted item can roll, and the odds of the wanted affixes.

import { AFFIX_BASES } from '../affix-bases.js';
import { $, esc, main, num, searchable } from '../dom.js';
import {
  fieldValue,
  groupedOptions,
  numberField,
  onFormInput,
  savedInputs,
  selectField,
  wholeNumber,
} from '../forms.js';
import { bullets, colorDamage, numberCell, options, table, itemArt, withPicture } from '../html.js';
import { matches } from '../lists.js';
import { save, toggle } from '../state.js';

const DEFAULTS = {
  code: 'amu',
  quality: 'rare',
  ilvl: 90,
  clvl: 90,
  chosen: [],
  q: '',
  locked: false,
  least: {},
};
// Below this chance a percentage says less than "1 in N".
const TINY = 0.0001;

const chosenBase = (inputs) => AFFIX_BASES.find((b) => b.code === inputs.code) || AFFIX_BASES[0];

const qualities = (base) => [
  ['magic', 'Magic'],
  ...(base.rare ? [['rare', 'Rare']] : []),
  ...(base.craft ? [['crafted', 'Crafted']] : []),
];

/** Everything the results need: the base, its levels, and which affixes are open to it. */
function rollSetup(inputs) {
  const base = chosenBase(inputs);
  const { quality, chosen } = inputs;
  const entered = wholeNumber(inputs.ilvl, 1, 99);
  const ilvl =
    quality === 'crafted' ? ITEMS.craftedLevel(wholeNumber(inputs.clvl, 1, 99), entered) : entered;
  const alvl = ITEMS.affixLevel(base, ilvl);
  const { prefixes, suffixes } = D2.affixes;
  const picked = [...prefixes, ...suffixes].filter(
    (a) => chosen.includes(a.id) && ITEMS.fits(a, base, quality) && ITEMS.inRange(a, alvl),
  );
  return { base, quality, ilvl, alvl, picked };
}

/** What the "Needs ilvl" column says about an affix. */
function neededLevel(affix, isOpen, { base, ilvl }) {
  const lowest = ITEMS.lowestItemLevel(affix, base);
  if (lowest === null) return 'never';
  if (!isOpen && lowest <= ilvl) return 'too high';
  return lowest === 1 ? 'any' : lowest;
}

function affixRow(affix, setup, total) {
  const isOpen = ITEMS.inRange(affix, setup.alvl);
  const isPicked = setup.picked.includes(affix);
  const box = `<input type="checkbox" data-affix="${affix.id}" aria-label="Want ${esc(affix.text)}"${isPicked ? ' checked' : ''}>`;
  const share = ((100 * ITEMS.weight(affix, setup.base)) / total).toFixed(2);
  return `<tr${isOpen ? '' : ' class="off"'}><td>${isOpen ? box : ''}</td><td>${colorDamage(affix.text)}<br><span class="magic">${esc(affix.name)}</span></td>${numberCell(neededLevel(affix, isOpen, setup))}${numberCell(affix.req)}${numberCell(isOpen ? share + '%' : '-')}</tr>`;
}

function affixSection(title, affixes, setup, { q, locked }) {
  const { base, quality, alvl } = setup;
  const possible = affixes.filter((a) => ITEMS.fits(a, base, quality));
  const total = possible
    .filter((a) => ITEMS.inRange(a, alvl))
    .reduce((sum, a) => sum + ITEMS.weight(a, base), 0);
  const groups = [...new Set(possible.map((a) => a.group))];
  const rows = possible
    .filter((a) => matches(q, a.name, a.text) && (locked || ITEMS.inRange(a, alvl)))
    .toSorted((a, b) => groups.indexOf(a.group) - groups.indexOf(b.group) || a.level - b.level);
  const body = rows.length
    ? table(
        ['', 'Affix', 'Needs ilvl', 'Level', 'One roll'],
        rows.map((a) => affixRow(a, setup, total)),
      )
    : '<p>None for this base and filter.</p>';
  return `<section><h2>${title} (${rows.length})</h2>${body}</section>`;
}

function automaticAffixes({ base, alvl }) {
  const affixes = D2.affixes.automatic.filter(
    (a) => a.group === base.auto && ITEMS.inRange(a, alvl),
  );
  return affixes.length
    ? `<h2>Automatic affix</h2><p>Every ${esc(base.name)} also gets one of these:</p>${bullets(affixes.map((a) => a.text))}`
    : '';
}

/** Several tiers of one stat count as one affix: the one with the highest required level. */
function strictestPerGroup(affixes) {
  const strictest = new Map();
  for (const a of affixes) {
    const known = strictest.get(a.group);
    if (!known || a.req > known.req) strictest.set(a.group, a);
  }
  return [...strictest.values()];
}

/** The picked affixes of one stat that roll a single number, as one entry with the whole range. */
function rolledStats(picked) {
  const stats = new Map();
  for (const affix of picked) {
    const range = ITEMS.rollRange(affix);
    const text = affix.text.replace(/\[?\d+(?:-\d+\])?/, 'X');
    const key = ITEMS.groupKey(affix);
    const known = stats.get(key);
    if (!known) stats.set(key, { key, text, range });
    else if (known.range && range && known.text === text)
      known.range = [Math.min(known.range[0], range[0]), Math.max(known.range[1], range[1])];
    else known.range = null;
  }
  return [...stats.values()].filter(({ range }) => range && range[0] < range[1]);
}

const leastFields = (picked, least) =>
  rolledStats(picked)
    .map(({ key, text, range: [low, high] }) =>
      numberField(key, `Lowest X for ${esc(text)}`, {
        value: least[key] || low,
        min: low,
        max: high,
      }),
    )
    .join('');

/** The lowest value wanted for each stat that has a field. */
const leastWanted = (picked, least) =>
  Object.fromEntries(
    rolledStats(picked).map(({ key, range: [low, high] }) => [
      key,
      wholeNumber(least[key] || low, low, high),
    ]),
  );

function oddsText({ base, quality, ilvl, picked }, saved) {
  if (!picked.length) return '<p>Tick one or more affixes for the odds.</p>';
  const { prefixes, suffixes } = D2.affixes;
  const wanted = new Set(picked.map((a) => a.id));
  const least = leastWanted(picked, saved);
  const chance = ITEMS.chance({ base, quality, ilvl, prefixes, suffixes, chosen: wanted, least });
  if (chance === 0)
    return '<p class="answer">These cannot be on one item.</p><p>An item holds at most one affix from each stat group, three prefixes and three suffixes (one of each if magic).</p>';
  const percent = chance < TINY ? '' : ` (${(100 * chance).toPrecision(3)}%)`;
  const level = ITEMS.requiredLevel(base, quality, strictestPerGroup(picked));
  return `<p class="answer">1 in ${num(Math.round(1 / chance) || 1)}${percent}</p><p>For each ${quality} ${esc(base.name)} of this item level. Required level ${level} with only these affixes. Wanted: ${picked.map((a) => esc(a.text)).join('; ')}.</p>`;
}

const levelText = ({ base, quality, ilvl, alvl }) =>
  `<p>${quality === 'crafted' ? `Crafted item level ${ilvl}. ` : ''}Affix level ${alvl}.${ilvl < base.qlvl ? ` This base counts as item level ${base.qlvl} at least.` : ''}</p>`;

function drawResults(inputs) {
  const setup = rollSetup(inputs);
  const filter = { q: searchable(inputs.q.trim()), locked: inputs.locked };
  const { prefixes, suffixes } = D2.affixes;
  $('#list').innerHTML =
    `<div class="cols two">${affixSection('Prefixes', prefixes, setup, filter)}${affixSection('Suffixes', suffixes, setup, filter)}</div>${automaticAffixes(setup)}`;
  $('#odds').innerHTML = withPicture(
    itemArt(setup.base.name),
    levelText(setup) + oddsText(setup, inputs.least),
  );
  save();
}

function formFields(inputs) {
  const base = chosenBase(inputs);
  const kinds = qualities(base);
  if (!kinds.some(([quality]) => quality === inputs.quality)) inputs.quality = 'magic';
  const crafted = inputs.quality === 'crafted';
  const bases = groupedOptions(
    AFFIX_BASES,
    (b) => b.kind,
    (b) => [b.code, b.name],
    base.code,
  );
  return (
    selectField('code', 'Base', bases) +
    selectField('quality', 'Quality', options(kinds, inputs.quality)) +
    numberField('ilvl', crafted ? 'Item level of the ingredient' : 'Item level', {
      value: inputs.ilvl,
      min: 1,
      max: 99,
    }) +
    (crafted ? numberField('clvl', 'Your level', { value: inputs.clvl, min: 1, max: 99 }) : '')
  );
}

export function affixesPage() {
  const inputs = savedInputs('affix', DEFAULTS);
  main.innerHTML = `<h1>Affix calculator</h1><p>See what a magic, rare or crafted item can roll, and tick what you want to get the odds. If you tick several tiers of one stat, any of them counts. Then set the lowest value you would accept.</p>
    <div class="form"></div><div id="odds" aria-live="polite"></div>
    <div class="form" id="least"></div>
    <div class="bar"><input name="q" type="search" placeholder="Filter by name or stat" aria-label="Filter affixes" value="${esc(inputs.q)}"><label><input name="locked" type="checkbox"${inputs.locked ? ' checked' : ''}> Show affixes this item level cannot roll</label><button id="clear">Clear ticks</button></div><div id="list"></div>
    <p class="dim">One roll = the chance when the game picks one prefix or one suffix. Ethereal, sockets and staff mods are separate rolls. Staff mods have their own <a href="#staffmods">calculator</a>.</p>`;
  const form = $('.form');
  const draw = () => {
    $('#least').innerHTML = leastFields(rollSetup(inputs).picked, inputs.least);
    drawResults(inputs);
  };
  const drawForm = () => {
    form.innerHTML = formFields(inputs);
    draw();
  };
  onFormInput(form, inputs, { drawForm, drawResults: draw });
  $('#least').addEventListener('input', (e) => {
    inputs.least[e.target.name] = e.target.value;
    drawResults(inputs);
  });
  $('.bar').addEventListener('input', (e) => {
    inputs[e.target.name] = fieldValue(e.target);
    draw();
  });
  $('#clear').addEventListener('click', () => {
    inputs.chosen = [];
    inputs.least = {};
    draw();
  });
  $('#list').addEventListener('change', (e) => {
    const id = e.target.dataset.affix;
    if (!id) return;
    toggle(inputs.chosen, id);
    draw();
    $(`[data-affix="${id}"]`)?.focus();
  });
  drawForm();
}
