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
} from '../html.js';
import { uniqueCards } from '../item-lists.js';
import { hint } from '../tooltips.js';

export function charmsPage() {
  const recipes = D2.cube.filter((c) => c.group === 'Sunder charms');
  main.innerHTML = `<h1>Charms</h1>
    <h2>Unique charms</h2>${uniqueCards((u) => ['Annihilus', 'Hellfire Torch', "Gheed's Fortune"].includes(u.name))}
    <h2>Skill grand charms</h2><p>Each adds +1 to one skill tree. All need item level 50 and character level 42. Reroll one with 3 perfect gems. The tier is the original author's opinion and predates the Warlock.</p>${table(
      ['Prefix', 'Skill tree', 'Class', 'Tier'],
      D2.skillers.map((k) =>
        row([
          `<span class="magic">${esc(k.prefix)}</span>`,
          esc(k.tab),
          className(k.cls),
          k.tier || '-',
        ]),
      ),
    )}
    <h2>Latent sunder charms</h2><p>They break one kind of monster immunity and lower your own resistance to it. <a href="#mechanics">What counts against immune monsters</a>. They drop in Hell, from Heralds of Terror or from any monster that drops item level 75 or higher.</p>${uniqueCards((u) => u.name.startsWith('Latent '))}
    <h2>Renewed sunder charms</h2><p>Cube a latent charm to fix its penalty at the lowest value and add random bonuses.</p>${table(
      ['Put in', 'Get'],
      recipes.map((c) => row([esc(c.in), hint('u:' + c.out, 'unique', c.out)])),
    )}<br>${uniqueCards((u) => u.name.startsWith('Renewed '))}`;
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
