// Magic Find gear by slot, with set bonuses, affixes, sockets and charms.

import { AFFIX_BASES } from '../affix-bases.js';
import { esc, main } from '../dom.js';
import { icon, itemArt, framed, numberCell, row, section, table, withPicture } from '../html.js';
import { SLOTS, gearFor } from '../magic-find-gear.js';
import { hint } from '../tooltips.js';

const LEVEL = 99;
const PER_LEVEL = 'Based on Character Level';
// Slots whose magic and rare items can have Magic Find, with a base to look the affixes up.
const AFFIX_SLOTS = ['Boots', 'Leather Gloves', 'Circlet', 'Amulet', 'Ring', 'Jewel'];
const CHARMS = ['Small Charm', 'Large Charm', 'Grand Charm'];

const range = ([low, high]) => (low === high ? `${high}%` : `${low}-${high}%`);
const amountOf = (lines) =>
  range(LOOT.magicFindOf(lines, LEVEL)) +
  (lines.some((l) => LOOT.lineMagicFind(l, LEVEL) && l.includes(PER_LEVEL)) ? ' at level 99' : '');

const gearRow = (gear) =>
  row([
    withPicture(gear.art, hint(gear.id, gear.color, gear.name)),
    numberCell(amountOf(gear.lines)),
  ]);

function slotSection([, name, type]) {
  const gear = gearFor(type).filter((g) => LOOT.magicFindOf(g.lines, LEVEL)[1]);
  return gear.length ? section(name, table(['Item', 'Magic Find'], gear.map(gearRow))) : '';
}

const setRows = () =>
  D2.sets.flatMap((set) =>
    LOOT.setBonuses(set, LEVEL).map((bonus) =>
      row([
        `<span class="set">${esc(set.name)}</span>`,
        bonus.pieces === set.items.length ? `All ${bonus.pieces}` : `${bonus.pieces} items`,
        bonus.item ? hint(`s:${bonus.item}`, 'set', bonus.item) : 'Any of them',
        numberCell(range(bonus.amount) + (set.name.startsWith('Naj') ? ' at level 99' : '')),
      ]),
    ),
  );

/** The best Magic Find an affix list gives a base in a quality, as [worst, best] of the top tier. */
function bestTier(list, base, quality) {
  const tiers = list
    .filter((a) => ITEMS.fits(a, base, quality))
    .map((a) => LOOT.magicFindOf([a.text], LEVEL))
    .toSorted((a, b) => b[1] - a[1]);
  return tiers[0] || [0, 0];
}

function affixRow(name) {
  const base = AFFIX_BASES.find((b) => b.name === name);
  const { prefixes, suffixes } = D2.affixes;
  const total = (quality) => {
    const [p, s] = [prefixes, suffixes].map((list) => bestTier(list, base, quality));
    return p[1] + s[1] ? range([p[0] + s[0], p[1] + s[1]]) : '-';
  };
  return row([
    withPicture(itemArt(name), esc(name)),
    numberCell(total('magic')),
    numberCell(base.rare ? total('rare') : '-'),
  ]);
}

function socketTable() {
  const topaz = D2.gems.find((g) => g.name === 'Topaz').tiers.at(-1);
  const ist = D2.runes.find((r) => r.name === 'Ist');
  const each = (lines) => LOOT.magicFindOf(lines, LEVEL)[1];
  const filled = [
    ['gem-topaz_perfect', 'Perfect Topaz', 'Helm', each(topaz.helm), 3],
    ['gem-topaz_perfect', 'Perfect Topaz', 'Body armor', each(topaz.helm), 4],
    ['rune-ist', 'Ist', 'Helm', each(ist.helm), 3],
    ['rune-ist', 'Ist', 'Body armor', each(ist.helm), 4],
    ['rune-ist', 'Ist', 'Shield', each(ist.shield), 4],
    ['rune-ist', 'Ist', 'Weapon', each(ist.weapon), 6],
  ];
  return table(
    ['Socket with', 'In', 'Each', 'All sockets'],
    filled.map(([key, name, where, amount, sockets]) =>
      row([
        framed(icon(key), name),
        where,
        numberCell(`${amount}%`),
        numberCell(`${amount * sockets}% (${sockets})`),
      ]),
    ),
  );
}

const loose = () =>
  D2.uniques.filter(
    (u) =>
      LOOT.magicFindOf(u.stats, LEVEL)[1] &&
      ['cm3', 'cjw'].includes(u.code) &&
      !u.name.startsWith('Renewed'),
  );

export function magicFindGearPage() {
  main.innerHTML = `<h1>Magic Find gear</h1><p>Every item in the game data with Magic Find, the most first. Runewords include their runes and show an example base. Enter yours in the <a href="#mf">Magic Find calculator</a>.</p>
    <div class="cols two">${SLOTS.map(slotSection).join('')}</div>
    <h2>Set bonuses</h2><p>Warlord's Glory is in the Chinese edition only.</p>${table(['Set', 'Worn', 'You must wear', 'Magic Find'], setRows())}
    <div class="cols two">
    ${section('Sockets', `<p>A shield or weapon with Topaz gives no Magic Find.</p>${socketTable()}`)}
    ${section(
      'Magic and rare items',
      `<p>The best prefix and suffix together. Rare items cannot have the highest ones.</p>${table(['Base', 'Magic item', 'Rare item'], AFFIX_SLOTS.map(affixRow))}`,
    )}
    ${section(
      'Charms',
      `<p>Per charm. Small charms hold the most for the space they take.</p>${table(
        ['Charm', 'Magic Find'],
        CHARMS.map((name) => {
          const base = D2.trinkets.find((t) => t.name === name);
          const total = [D2.affixes.prefixes, D2.affixes.suffixes].map((list) =>
            bestTier(list, base, 'magic'),
          );
          return row([
            withPicture(itemArt(name), esc(name)),
            numberCell(range([total[0][0] + total[1][0], total[0][1] + total[1][1]])),
          ]);
        }),
      )}`,
    )}
    ${section(
      'Unique charms and Colossal Jewels',
      `<p>You can carry one Gheed's Fortune and one Renewed sunder charm. A Renewed sunder charm can have 14-25% as one of its bonuses. Only one Colossal Jewel counts at a time.</p>${table(
        ['Item', 'Magic Find'],
        loose().map((u) =>
          row([
            withPicture(u.art, hint(`u:${u.name}`, 'unique', u.name)),
            numberCell(amountOf(u.stats)),
          ]),
        ),
      )}`,
    )}</div>`;
}
