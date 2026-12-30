// Drop odds of unique and set items from the bosses players farm in Hell.

import { $, esc, main, num } from '../dom.js';
import {
  groupedOptions,
  numberField,
  onFormInput,
  savedInputs,
  selectField,
  wholeNumber,
} from '../forms.js';
import { numberCell, options, row, table, withPicture } from '../html.js';
import { save } from '../state.js';
import { hint } from '../tooltips.js';

const DEFAULTS = { item: 'Harlequin Crest', mf: 300, players: '1' };
const MOST_MAGIC_FIND = 2000;
const PLAYERS = [
  ['1', '1 or 2'],
  ['2', '3 or 4'],
  ['3', '5 or 6'],
  ['4', '7 or 8'],
];
const GROUPS = [
  ['unique', 'Unique items', D2.uniques],
  ['set', 'Set items', D2.sets.flatMap((s) => s.items)],
];
const { sources } = D2.odds;
const highestLevel = Math.max(...sources.map((s) => s.level));

const DROPS = GROUPS.flatMap(([quality, group, rivals]) =>
  rivals
    .filter((item) => item.weight && item.qlvl <= highestLevel)
    .map((item) => ({ item, quality, group, rivals })),
).toSorted((a, b) => a.item.name.localeCompare(b.item.name));

const oneIn = (chance) => `1 in ${num(Math.max(1, Math.round(1 / chance)))}`;

const situation = (inputs) => ({
  magicFind: wholeNumber(inputs.mf, 0, MOST_MAGIC_FIND),
  players: Number(inputs.players),
});

/** Where an item drops, the best odds first. */
const places = (drop, inputs) =>
  sources
    .map((source) => ({
      source,
      chance: LOOT.perKill(drop, source, D2.odds, situation(inputs)),
    }))
    .filter(({ chance }) => chance)
    .toSorted((a, b) => b.chance - a.chance);

const itemName = ({ item, quality }) =>
  hint(`${quality === 'unique' ? 'u' : 's'}:${item.name}`, quality, item.name);

const sourceName = ({ name }) => withPicture(D2.itemArt[name], esc(name));

function chosenItem(inputs) {
  const drop = DROPS.find((d) => d.item.name === inputs.item);
  const found = places(drop, inputs);
  if (!found.length) return '<p class="answer">None of these monsters drops it</p>';
  return `${withPicture(drop.item.art, `<p class="answer">${oneIn(found[0].chance)} from ${esc(found[0].source.name)}</p><p>${itemName(drop)}, ${esc(drop.item.base)}, item level ${drop.item.qlvl} or more</p>`)}${table(
    ['Hell', 'Monster level', 'Per kill'],
    found.map(({ source, chance }) =>
      row([sourceName(source), numberCell(source.level), numberCell(oneIn(chance))]),
    ),
  )}`;
}

function popularRow(name, inputs) {
  const drop = DROPS.find((d) => d.item.name === name);
  const [first, second] = places(drop, inputs);
  return row([
    withPicture(drop.item.art, itemName(drop)),
    esc(first.source.name),
    numberCell(oneIn(first.chance)),
    second ? esc(second.source.name) : '-',
    second ? numberCell(oneIn(second.chance)) : '-',
  ]);
}

const popular = (inputs) =>
  `<h2>Popular items</h2><p>With the Magic Find and players above.</p>${table(
    ['Item', 'Best monster', 'Per kill', 'Second best', 'Per kill'],
    D2.popularDrops.map((name) => popularRow(name, inputs)),
  )}`;

const formFields = (inputs) =>
  selectField(
    'item',
    'Item',
    groupedOptions(
      DROPS,
      (d) => d.group,
      (d) => [d.item.name, d.item.name],
      inputs.item,
    ),
  ) +
  numberField('mf', 'Your Magic Find', { value: inputs.mf, max: MOST_MAGIC_FIND }) +
  selectField('players', '/players', options(PLAYERS, inputs.players));

export function oddsPage(query) {
  const inputs = savedInputs('odds', DEFAULTS);
  if (query) inputs.item = query;
  if (!DROPS.some((d) => d.item.name === inputs.item)) inputs.item = DEFAULTS.item;
  main.innerHTML = `<h1>Drop odds</h1><p>How often one kill in Hell drops a unique or set item, calculated from the drop tables of patch 3.4.</p><div class="form"></div><div id="list"></div>
    <h2>What the numbers mean</h2><ul><li>1 in 500 is an average. After 500 kills you have found one with a chance of 63%.</li><li>For level 85 areas the odds are for one champion or unique monster, and the picture shows a Blood Lord as an example. Most of these areas hold about five packs of them, and a full run counts all of them. See <a href="#farming">Item farming</a>.</li><li>The players setting is for playing alone. Party members near you count in full.</li><li>A unique drops once per game. The odds leave out that a second copy fails.</li><li>Cow King's Leathers drop only from Hell Bovines, and event items such as the Annihilus have their own sources. They are not in the list.</li><li>For the Council, the odds are for one member.</li></ul>`;
  const form = $('.form');
  const draw = () => {
    $('#list').innerHTML = chosenItem(inputs) + popular(inputs);
    save();
  };
  const drawForm = () => {
    form.innerHTML = formFields(inputs);
    draw();
  };
  onFormInput(form, inputs, { drawForm, drawResults: draw });
  drawForm();
}
