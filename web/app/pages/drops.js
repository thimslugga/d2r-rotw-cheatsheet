// How Magic Find works and how many items drop.

import { main } from '../dom.js';
import { numberCell, row, section, table, textTable } from '../html.js';

const AMOUNTS = [50, 100, 200, 300, 400, 500, 750, 1000];
// How far Magic Find can raise each quality, in percent. Magic items have no limit.
const LIMITS = [250, 500, 600];
const PLAYERS = ['1 or 2', '3 or 4', '5 or 6', '7 or 8'];

const magicFindTable = () =>
  table(
    ['Your Magic Find', 'Unique', 'Set', 'Rare', 'Magic'],
    AMOUNTS.map((amount) =>
      row([
        numberCell(amount + '%'),
        ...LIMITS.map((limit) => numberCell(`+${ITEMS.effectiveMagicFind(amount, limit)}%`)),
        numberCell(`+${amount}%`),
      ]),
    ),
  );

const playersTable = () =>
  table(
    ['/players', 'Empty rolls'],
    PLAYERS.map((players, i) => row([numberCell(players), numberCell(D2.emptyPicks[i] + '%')])),
  );

// [myth, what is true]
const MYTHS = [
  ['It gives more or better runes', 'It does nothing for runes, gems and keys.'],
  ['It gives fewer runes', 'It does not touch them either way.'],
  ['More items drop', 'The number of items depends on the monster and the number of players.'],
  ['You find more elite bases', 'The base is chosen first, from the drop class of the monster.'],
  ['It helps gambling, crafting and the cube', 'None of them use it.'],
  ['It has breakpoints', 'Each point helps a little less than the one before.'],
  ['Too much of it hurts', 'More never lowers your chances of a unique.'],
  ['Gold Find gives more piles', 'It makes each pile bigger. The number stays the same.'],
];

const myths = () =>
  section('Myths about Magic Find and Gold Find', textTable(MYTHS, ['People say', 'What happens']));

const goldFind = () =>
  section(
    'Gold Find',
    '<ul><li>With 100% Gold Find, 100 gold on the ground becomes 200.</li><li>There is no limit and no loss at high values.</li><li>When a mercenary or summon kills, its Gold Find is added to yours.</li><li>If gold is the sixth item of a kill, Gold Find does not count for it.</li></ul>',
  );

const failedItems = () =>
  section(
    'Failed uniques and sets',
    '<p>Not every base has a unique or set version at the level of the monster. When the test passes anyway, you get something else:</p><ul><li>A failed unique becomes a rare item with three times the durability.</li><li>A failed set item becomes a magic item with twice the durability.</li><li>A unique that already dropped in this game fails too.</li></ul>',
  );

// Chance of each result of a special chest, from the code of patch 1.10.
const SUPER_CHEST = [
  ['A unique item, if one fits', '2%'],
  ['A set item, if one fits', '4%'],
  ['A rare item', '6%'],
  ['Three magic items', '20%'],
  ['Two magic items', '30%'],
  ['One magic item', '38%'],
];

const chests = () =>
  section(
    'Chests',
    `<p>One unlocked chest in four is empty. Locked chests always hold something and drop twice. What can drop follows the monster level of the area.</p><p>A super chest, the sparkling kind at the end of many dungeons, first rolls one of these and then drops ordinary items:</p>${textTable(SUPER_CHEST, ['Super chest', 'Chance'])}<p>These numbers come from the code of patch 1.10. No source for the current version confirms or changes them.</p>`,
  );

export function dropsPage() {
  main.innerHTML = `<h1>Magic Find and drops</h1><p>To work with your own numbers use the <a href="#mf">Magic Find calculator</a> and <a href="#odds">Drop odds</a>. For items that have it see <a href="#mfgear">Magic Find gear</a>.</p><div class="cols two">
    ${section(
      'Magic Find',
      `<p>The game first picks the base item, then tests it for unique, set, rare and magic, in that order. The first test that passes decides. Magic Find raises the chance of each test, with less gain the more you have.</p>${magicFindTable()}`,
    )}
    ${section(
      'Players and empty rolls',
      `<p>A monster can roll nothing. More players in the game make that less likely, so more items drop. The table shows a common monster in Act 5 of Hell, killed alone and offline.</p>${playersTable()}<p>Online, party members in your area count in full and everyone else counts half. A monster keeps the player count it appeared with, so set /players before you enter the area.</p>`,
    )}
    ${myths()}
    ${failedItems()}
    ${goldFind()}
    ${chests()}
    ${section(
      'Good to know',
      '<ul><li>Only the Magic Find of the killer counts, not that of other players. When a mercenary or summon kills, its Magic Find is added to yours.</li><li>Find Item rolls the drop of a corpse a second time, without empty rolls. The Magic Find of the Barbarian counts.</li><li>One monster drops 6 items at most, gold included.</li><li>The item level is the level of the monster. Champions are 2 levels above the area, uniques and their minions 3.</li><li>For farming spots, see <a href="#farming">Item farming</a> and <a href="#runefarming">Rune farming</a>.</li></ul>',
    )}</div>`;
}
