// Magic and rare items that players keep.

import { affixGoal } from '../affix-goals.js';
import { esc, main } from '../dom.js';
import { itemArt, numberCell, row, stats, table, withPicture } from '../html.js';

function magicRow(keeper) {
  const { base, affixes, itemLevel, level } = affixGoal(keeper, 'magic');
  const [prefix, suffix] = affixes;
  return row([
    withPicture(
      itemArt(base.name),
      `<span class="magic">${esc(`${prefix.name} ${base.name} ${suffix.name}`)}</span><br><span class="dim">${esc(keeper.why)}</span>`,
    ),
    stats(affixes.map((a) => a.text)),
    numberCell(itemLevel > base.qlvl ? itemLevel : 'any'),
    numberCell(level),
  ]);
}

const rareRow = ([name, wanted]) => row([withPicture(itemArt(name), esc(name)), esc(wanted)]);

export function keepersPage() {
  main.innerHTML = `<h1>Magic and rare items to keep</h1><p>What players look for on blue and yellow items. The picks are opinion. The levels are calculated from the game data. For charms see <a href="#charms">Valuable charms</a>.</p>
    <h2>Magic items</h2><p>Item level is the lowest that allows both affixes. "Any" means that every drop of the base is high enough.</p>${table(
      ['Item', 'Affixes', 'Item level', 'Your level'],
      D2.keepers.map(magicRow),
    )}
    <h2>Rare items</h2><p>A good rare has three or four of these. The base is an example.</p>${table(['Base', 'Look for'], D2.rareWants.map(rareRow))}
    <p>To see how rare a combination is, use the <a href="#affixes">affix calculator</a>. To value a ring, use the <a href="#ring">rare ring calculator</a>.</p>`;
}
