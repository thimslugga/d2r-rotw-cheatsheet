// How Magic Find works and how many items drop.

import { main } from '../dom.js';
import { numberCell, row, section, table } from '../html.js';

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

export function dropsPage() {
  main.innerHTML = `<h1>Magic Find and drops</h1><div class="cols two">
    ${section(
      'Magic Find',
      `<p>The game first picks the base item, then tests it for unique, set, rare and magic, in that order. The first test that passes decides. Magic Find raises the chance of each test, with less gain the more you have.</p>${magicFindTable()}`,
    )}
    ${section(
      'Players and empty rolls',
      `<p>A monster can roll nothing. More players in the game make that less likely, so more items drop. The table shows a common monster in Act 5 of Hell, killed alone and offline.</p>${playersTable()}<p>Online, party members in your area count in full and everyone else counts half. A monster keeps the player count it appeared with, so set /players before you enter the area.</p>`,
    )}
    ${section(
      'What Magic Find leaves alone',
      '<ul><li>Runes, gems and keys.</li><li>The number of items that drop.</li><li>Kills by other players. Only the Magic Find of the killer counts.</li></ul>',
    )}
    ${section(
      'Good to know',
      '<ul><li>When a mercenary or summon kills, its Magic Find is added to yours.</li><li>Find Item rolls the drop of a corpse a second time, without empty rolls. The Magic Find of the Barbarian counts.</li><li>One monster drops 6 items at most, gold included.</li><li>The item level is the level of the monster. Champions are 2 levels above the area, uniques and their minions 3.</li><li>For farming spots, see <a href="#farming">Item farming</a> and <a href="#runefarming">Rune farming</a>.</li></ul>',
    )}</div>`;
}
