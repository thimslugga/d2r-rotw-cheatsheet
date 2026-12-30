// Items that bring mana back, and mana potions.

import { esc } from '../dom.js';
import { runewordGear, setGear, uniqueGear } from '../gear-list.js';
import { framed, icon, numberCell, row, section, table, withPicture } from '../html.js';
import { hint } from '../tooltips.js';

const REGENERATE = /Regenerate Mana \[?(\d+)(?:-(\d+))?\]?%/;
const AFTER_KILL = /\+\[?(\d+)(?:-(\d+))?\]? to Mana after each Kill/;
// How much of a potion each class gets, in the order of the page.
const POTION_CLASSES = [
  ['Druid, Necromancer, Sorceress', 2],
  ['Amazon, Assassin, Paladin', 1.5],
  ['Barbarian', 1],
];

/** The amount in the first line that matches, as [worst, best], or null. */
function amountIn(lines, pattern) {
  const found = lines.map((line) => line.match(pattern)).find(Boolean);
  return found ? [Number(found[1]), Number(found[2] ?? found[1])] : null;
}

const range = ([low, high]) => (low === high ? `${high}` : `${low}-${high}`);

function gearRows(pattern, unit) {
  const seen = new Set();
  return [...uniqueGear(), ...setGear(D2.sets), ...runewordGear()]
    .map((gear) => ({ gear, amount: amountIn(gear.lines, pattern) }))
    .filter(({ gear, amount }) => amount && !seen.has(gear.id) && seen.add(gear.id))
    .toSorted((a, b) => b.amount[1] - a.amount[1] || a.gear.name.localeCompare(b.gear.name))
    .map(({ gear, amount }) =>
      row([
        withPicture(gear.art, hint(gear.id, gear.color, gear.name)),
        numberCell(range(amount) + unit),
      ]),
    );
}

const bonusRow = (name, pieces, amount) =>
  row([`<span class="set">${esc(name)}</span>`, pieces, numberCell(`${range(amount)}%`)]);

/** Set bonuses with Regenerate Mana, for the whole set or for one of its items. */
const setRows = () =>
  D2.sets.flatMap((set) => {
    const full = [`All ${set.items.length}`, set.full];
    const own = set.items.flatMap((i) => i.partial.map((step) => [i.name, ...step]));
    const shared = [...set.partial, full].map((step) => [set.name, ...step]);
    return [...own, ...shared]
      .map(([name, pieces, lines]) => [name, pieces, amountIn(lines, REGENERATE)])
      .filter(([, , amount]) => amount)
      .map((bonus) => bonusRow(...bonus));
  });

const potions = () =>
  `<h2>Mana potions</h2>${table(
    ['Class', ...D2.manaRecovery.potions.map(([name]) => name.replace(/ Mana Potion$/, ''))],
    POTION_CLASSES.map(([names, factor]) =>
      row([names, ...D2.manaRecovery.potions.map(([, base]) => numberCell(base * factor))]),
    ),
  )}<p>Each works for 5.12 seconds. No source gives the amount for a Warlock. Energy gives a chance of double the amount: about 1 in 4 at 100 Energy, and 1 in 2 at 200.</p>`;

/** Runes and gems that bring mana back in armor, helms or shields. */
function socketRows() {
  const perfect = (name) => D2.gems.find((g) => g.name === name).tiers.at(-1);
  const rune = (name) => D2.runes.find((r) => r.name === name);
  return [
    ['gem-skull_perfect', 'Perfect Skull', 'Helm or armor', perfect('Skull').helm, REGENERATE, '%'],
    ['rune-eth', 'Eth', 'Helm, armor or shield', rune('Eth').helm, REGENERATE, '%'],
    ['rune-tir', 'Tir', 'Any item', rune('Tir').helm, AFTER_KILL, ' per kill'],
  ].map(([key, name, where, lines, pattern, unit]) =>
    row([framed(icon(key), name), where, numberCell(range(amountIn(lines, pattern)) + unit)]),
  );
}

export const manaGear = () =>
  `<div class="cols two">${section(
    'Items with Regenerate Mana',
    table(['Item', 'Regenerate Mana'], gearRows(REGENERATE, '%')),
  )}${section(
    'Items with Mana after each Kill',
    table(['Item', 'Per kill'], gearRows(AFTER_KILL, '')),
  )}${section(
    'Set bonuses',
    `<p>Bonuses of one set add up.</p>${table(['Set or item', 'Worn', 'Regenerate Mana'], setRows())}`,
  )}${section('Sockets', table(['Socket with', 'In', 'Mana'], socketRows()))}</div>${potions()}`;
