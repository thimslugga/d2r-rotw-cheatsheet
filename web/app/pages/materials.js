// Charms, tokens and other event items, belts and gems.

import { esc, main } from '../dom.js';
import {
  className,
  icon,
  numberCell,
  picture,
  row,
  section,
  table,
  itemArt,
  itemTable,
  stats,
  withPicture,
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

function charmsOfSize(code) {
  const { name } = D2.trinkets.find((t) => t.code === code);
  return `${withPicture(itemArt(name), `<h3>${name}s</h3>`)}${table(
    ['Known as', 'Name in the game', 'Stats', 'Level', 'Item level'],
    D2.valuableCharms.filter((c) => c.base === code).map(valuableCharmRow),
  )}`;
}

const valuableCharms = () =>
  `<h2>Valuable charms</h2><p>Magic charms that players keep or trade, named after their best rolls. 3/20/20 means 3 maximum damage, 20 attack rating and 20 life. The other single resistances roll the same as lightning. On one charm, both poison affixes add up in strength and in time, so 175 and 50 over 6 seconds become 451 over 12 seconds.</p>${[
    'cm1',
    'cm2',
    'cm3',
  ]
    .map(charmsOfSize)
    .join('')}`;

const ORIGINAL_SUNDER = new Set(
  D2.uniques.filter((u) => u.name.startsWith('Latent ')).map((u) => u.name.slice('Latent '.length)),
);

function sunderCharms() {
  const recipes = D2.cube.filter((c) => c.group === 'Sunder charms');
  return `<h2>Sunder charms</h2><p>Introduced in Diablo II: Resurrected with patch 2.5 and Ladder Season Two (October 2022). They drop only in games without Reign of the Warlock, from terrorized champions, uniques, super uniques and bosses in Hell. One you bring into Reign of the Warlock still works, but the cube recipes below do not accept it.</p>${uniqueCards((u) => ORIGINAL_SUNDER.has(u.name))}
    <h2>Latent sunder charms</h2><p>They break one kind of monster immunity and lower your own resistance to it. <a href="#mechanics">What counts against immune monsters</a>. They drop in Hell, from Heralds of Terror or from any monster that drops item level 75 or higher.</p>${uniqueCards((u) => u.name.startsWith('Latent '))}
    <h2>Renewed sunder charms</h2><p>Cube a latent charm to fix its penalty at the lowest value and add random bonuses.</p>${table(
      ['Put in', 'Get'],
      recipes.map((c) => row([esc(c.in), hint('u:' + c.out, 'unique', c.out)])),
    )}<br>${uniqueCards((u) => u.name.startsWith('Renewed '))}`;
}

export function charmsPage() {
  main.innerHTML = `<h1>Charms</h1>
    ${valuableCharms()}
    ${skillGrandCharms()}
    <h2>Original unique charms</h2><p>These three are older than Diablo II: Resurrected. You can carry one of each.</p><ul>
      <li><b>Gheed's Fortune:</b> added in patch 1.10 (October 2003). It is an ordinary drop from any monster that drops item level 70 or higher.</li>
      <li><b>Annihilus:</b> added in patch 1.10 (October 2003). Kill the <a href="#clone">Diablo Clone</a> in Hell.</li>
      <li><b>Hellfire Torch:</b> added in patch 1.11 (August 2005). Finish the <a href="#pandemonium">Pandemonium Event</a> in Hell. The class it gives skills to is random.</li>
    </ul>${uniqueCards((u) => ['Annihilus', 'Hellfire Torch', "Gheed's Fortune"].includes(u.name))}
    ${sunderCharms()}`;
}

/** N of "1 in N kills", without a digit after the point once it says nothing. */
const oneIn = (n) => numberCell(`1 in ${n < 10 ? n : Math.round(n)}`);

export function tokensPage() {
  main.innerHTML = `<h1>Token of Absolution</h1>${picture(D2.itemArt['Token of Absolution'])}<p>Resets your skill and stat points. Cube one of each of the four essences to make it. Essences drop in Hell.</p>
    <h2>Essences</h2><p>Kills per essence, for one player and for /players 8.</p>${table(
      ['Boss', 'Essence', '/players 1', '/players 8'],
      D2.bossItems.map(({ boss, essence, essenceIn }) =>
        row([
          withPicture(itemArt(boss), esc(boss)),
          withPicture(itemArt(essence), esc(essence)),
          ...essenceIn.map(oneIn),
        ]),
      ),
    )}`;
}

const keyTable = (keys) =>
  table(
    ['Kill', 'In', 'Get', '/players 1', '/players 8'],
    keys.map(([boss, act, key]) =>
      row([
        withPicture(itemArt(boss), esc(boss)),
        act,
        withPicture(itemArt(key), esc(key)),
        ...D2.keyChances[key].map((n) => numberCell(`1 in ${n}`)),
      ]),
    ),
  );

export function keysPage() {
  main.innerHTML = `<h1>Keys</h1><p>Cube three different keys in Harrogath to open one random portal of the <a href="#pandemonium">Pandemonium Event</a>. The boss behind it drops one of the <a href="#organs">organs</a>. Keys drop in Hell.</p>${keyTable(D2.farming.pandemonium.keys)}`;
}

export function organsPage() {
  main.innerHTML = `<h1>Organs</h1><p>Cube three different organs in Harrogath to open Uber Tristram, the last part of the <a href="#pandemonium">Pandemonium Event</a>. Each comes from the boss behind one of the portals that <a href="#keys">keys</a> open.</p>${itemTable(D2.farming.pandemonium.organs, ['Portal', 'Boss', 'Get'])}`;
}

export function statuesPage() {
  main.innerHTML = `<h1>Ancient statues</h1><p>Cube all five to open the fight with the <a href="#ancients">Colossal Ancients</a>. ${D2.notes.statues}</p><h2>How often they drop</h2><p>Kills in Hell for the statue of that boss.</p>${table(
    [
      'Boss',
      'Statue',
      '/players 1',
      '/players 8',
      'Terrorized, /players 1',
      'Terrorized, /players 8',
    ],
    D2.bossItems.map(({ boss, statue, statueIn, terrorIn }) =>
      row([
        withPicture(itemArt(boss), esc(boss)),
        withPicture(itemArt(statue), esc(statue)),
        ...[...statueIn, ...terrorIn].map(oneIn),
      ]),
    ),
  )}<p>The first kill of a boss, for the quest, gives no statue. Andariel is the exception.</p>`;
}

export function shardsPage() {
  main.innerHTML = `<h1>Worldstone Shards</h1><p>${D2.notes.shards}</p>${itemTable(D2.farming.shards, ['Shard', 'Terrorizes'])}<p>See <a href="#terror">Terror zones</a> and <a href="#charms">Charms</a>.</p>`;
}

export function beltsPage() {
  main.innerHTML = `<h1>Belts and potion slots</h1><p>Without a belt you have 4 slots. Every exceptional and elite belt has all 16.</p>${table(
    ['Potion slots', 'Belts'],
    [...new Set(D2.belts.map((b) => b[1]))].map((n) =>
      row([
        numberCell(n),
        `<div class="gallery">${D2.belts
          .filter((b) => b[1] === n)
          .map((b) => withPicture(itemArt(b[0]), esc(b[0])))
          .join('')}</div>`,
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
              ...['weapon', 'helm', 'shield'].map((s) => t[s].map(esc).join('<br>')),
            ]),
          ),
          true,
        ),
      ),
    )
    .join('')}`;
}
