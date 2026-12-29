// Charms, event materials, belts and gems.

import { esc, main } from '../dom.js';
import {
  className,
  colorDamage,
  icon,
  numberCell,
  picture,
  row,
  section,
  table,
  itemTable,
  stats,
} from '../html.js';
import { uniqueCards } from '../item-lists.js';
import { hint } from '../tooltips.js';

const skillGrandCharms = () =>
  `<h2>Skill grand charms</h2><p>Also called skillers. Each adds +1 to one skill tree. All need item level 50 and character level 42. Reroll one with 3 perfect gems. The tier is the original author's opinion and predates the Warlock.</p>${table(
    ['Prefix', 'Skill tree', 'Class', 'Tier'],
    D2.skillers.map((k) =>
      row([
        `<span class="magic">${esc(k.prefix)}</span>`,
        esc(k.tab),
        className(k.cls),
        k.tier || '-',
      ]),
    ),
  )}`;

function valuableCharmRow(charm) {
  const base = D2.trinkets.find((t) => t.code === charm.base);
  // Without a prefix the charm is a skiller. Every skill prefix has the same levels.
  const affixes = [
    ITEMS.bestAffix(D2.affixes.prefixes, charm.prefix || D2.skillers[0].prefix, base),
    ITEMS.bestAffix(D2.affixes.suffixes, charm.suffix, base),
  ];
  const [prefix, suffix] = affixes;
  return row([
    `<b>${esc(charm.name)}</b>`,
    `<span class="magic">${esc(`${charm.prefix || '(Skill prefix)'} ${base.name} ${suffix.name}`)}</span>`,
    stats([charm.prefix ? prefix.text : '+1 to one skill tree', suffix.text]),
    numberCell(Math.max(...affixes.map((a) => a.req))),
    numberCell(Math.max(...affixes.map((a) => ITEMS.lowestItemLevel(a, base)))),
  ]);
}

const valuableCharms = () =>
  `<h2>Other valuable charms</h2><p>Magic charms that players keep or trade, named after their best rolls. 3/20/20 means 3 maximum damage, 20 attack rating and 20 life. The other single resistances roll the same as lightning. On one charm, both poison affixes add up in strength and in time, so 175 and 50 over 6 seconds become 451 over 12 seconds.</p>${table(
    ['Known as', 'Name in the game', 'Stats', 'Level', 'Item level'],
    D2.valuableCharms.map(valuableCharmRow),
  )}`;

const ORIGINAL_SUNDER = new Set(
  D2.uniques.filter((u) => u.name.startsWith('Latent ')).map((u) => u.name.slice('Latent '.length)),
);

function sunderCharms() {
  const recipes = D2.cube.filter((c) => c.group === 'Sunder charms');
  return `<h2>Original sunder charms</h2><p>The first version, from Ladder Season Two. They no longer drop, and no cube recipe makes or uses them.</p>${uniqueCards((u) => ORIGINAL_SUNDER.has(u.name))}
    <h2>Latent sunder charms</h2><p>They break one kind of monster immunity and lower your own resistance to it. <a href="#mechanics">What counts against immune monsters</a>. They drop in Hell, from Heralds of Terror or from any monster that drops item level 75 or higher.</p>${uniqueCards((u) => u.name.startsWith('Latent '))}
    <h2>Renewed sunder charms</h2><p>Cube a latent charm to fix its penalty at the lowest value and add random bonuses.</p>${table(
      ['Put in', 'Get'],
      recipes.map((c) => row([esc(c.in), hint('u:' + c.out, 'unique', c.out)])),
    )}<br>${uniqueCards((u) => u.name.startsWith('Renewed '))}`;
}

export function charmsPage() {
  main.innerHTML = `<h1>Charms</h1>
    ${skillGrandCharms()}
    ${valuableCharms()}
    <h2>Unique charms</h2>${uniqueCards((u) => ['Annihilus', 'Hellfire Torch', "Gheed's Fortune"].includes(u.name))}
    ${sunderCharms()}`;
}

export function tokensPage() {
  const f = D2.farming;
  main.innerHTML = `<h1>Tokens, keys and shards</h1><p>Event materials: where each one drops and what it makes.</p><div class="cols">
    ${section('Token of Absolution', picture(D2.itemArt['Token of Absolution']) + '<p>Resets your skill and stat points. Cube all four essences to make one. Essences drop in Hell.</p>' + itemTable(f.essences, ['Boss', 'Essence']))}
    ${section('Keys', '<p>Three different keys open a portal of the <a href="#pandemonium">Pandemonium event</a>.</p>' + itemTable(f.pandemonium.keys, ['Kill', 'In', 'Get']))}
    ${section('Organs', '<p>Three different organs open Uber Tristram.</p>' + itemTable(f.pandemonium.organs, ['Portal', 'Boss', 'Get']))}
    ${section('Statues', '<p>All five open the fight with the <a href="#ancients">Colossal Ancients</a>.</p>' + itemTable(f.statues, ['Boss', 'Statue']))}
    ${section('Worldstone Shards', `<p>${D2.notes.shards}</p>${itemTable(f.shards, ['Shard', 'Terrorizes'])}<p>See <a href="#terror">Terror zones</a> and <a href="#charms">Charms</a>.</p>`)}</div>`;
}

export function beltsPage() {
  main.innerHTML = `<h1>Belts and potion slots</h1><p>Without a belt you have 4 slots. Every exceptional and elite belt has all 16.</p>${table(
    ['Potion slots', 'Belts'],
    [...new Set(D2.belts.map((b) => b[1]))].map((n) =>
      row([
        numberCell(n),
        D2.belts
          .filter((b) => b[1] === n)
          .map((b) => esc(b[0]))
          .join(', '),
      ]),
    ),
  )}`;
}

export function gemsPage() {
  main.innerHTML = `<h1>Gems</h1>${D2.gems
    .map((g) =>
      section(
        g.name,
        table(
          ['Quality', 'Level', 'Weapon', 'Armor and helm', 'Shield'],
          g.tiers.map((t) =>
            row([
              `<td class="nw">${icon(`gem-${g.name.toLowerCase()}_${t.tier === 'Standard' ? 'normal' : t.tier.toLowerCase()}`)} ${t.tier}</td>`,
              numberCell(t.level),
              ...['weapon', 'helm', 'shield'].map((s) => t[s].map(colorDamage).join('<br>')),
            ]),
          ),
          true,
        ),
      ),
    )
    .join('')}`;
}
