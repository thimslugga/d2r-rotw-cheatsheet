// Crafting guide: how it works, the levels it needs, and what to craft.

import { affixGoal } from '../affix-goals.js';
import { esc, main } from '../dom.js';
import { labelCells, numberCell, row, runeNames, stats, table, textTable } from '../html.js';
import { ingredientPictures } from '../ingredients.js';

// From this item level a crafted item always has four affixes.
const FOUR_AFFIXES = 71;
const AFFIX_COUNTS = [
  ['1 to 30', '1 to 4'],
  ['31 to 50', '2 to 4'],
  ['51 to 70', '3 or 4'],
  ['71 or more', 'Always 4'],
];
// A gambled item is this far from your level.
const GAMBLE_LOW = -5;
const GAMBLE_HIGH = 4;
const HIGHEST = 99;
const LEVELS = [60, 65, 70, 74, 80, 85, 90, 93, 95, 99];

const gambled = (clvl, offset) => ITEMS.craftedLevel(clvl, Math.min(HIGHEST, clvl + offset));

/** The lowest level of the magic item that gives a crafted item level, or null when none does. */
function ingredientLevel(clvl, wanted) {
  for (let ilvl = 1; ilvl <= HIGHEST; ilvl++)
    if (ITEMS.craftedLevel(clvl, ilvl) >= wanted) return ilvl;
  return null;
}

const levelTable = () =>
  table(
    ['Your level', 'Magic item', 'Gambled'],
    LEVELS.map((clvl) =>
      row([
        numberCell(clvl),
        numberCell(ingredientLevel(clvl, FOUR_AFFIXES) ?? 'not possible'),
        numberCell(`${gambled(clvl, GAMBLE_LOW)}-${gambled(clvl, GAMBLE_HIGH)}`),
      ]),
    ),
  );

function craftRow(craft) {
  const goal = affixGoal(craft, 'crafted');
  const recipe = D2.cube.find((c) => c.out === craft.recipe);
  return row([
    `<b class="crafted">${esc(craft.recipe)}</b><br><span class="dim">${esc(craft.why)}</span>${ingredientPictures(recipe.in)}${runeNames(recipe.in)}`,
    stats(recipe.mods),
    stats(goal.affixes.map((a) => `${a.text} (${a.name})`)),
    numberCell(goal.itemLevel),
    numberCell(goal.level),
  ]);
}

export function craftingPage() {
  main.innerHTML = `<h1>Crafting guide</h1><p>A crafted item has the fixed bonuses of its recipe and up to four random affixes, like a rare item. You need a magic item of the right base, a jewel, a rune and a perfect gem. All recipes are under <a href="#cube/Crafting">Cube recipes and crafting</a>.</p>
    <h2>What to craft</h2><p>The wanted affixes are examples of a good result. The item level is the lowest that allows them, and your level is what the item then requires. Each other affix adds 3 levels.</p><div class="crafts">${table(
      ['Craft', 'Always has', 'Hope for', 'Item level', 'Your level'],
      D2.crafts.map(craftRow),
      true,
    )}</div>
    <div class="cols two"><section><h2>Item level and affixes</h2><p>The item level is half your level plus half the level of the magic item, each rounded down, and the jewel does not matter.</p>${textTable(AFFIX_COUNTS, ['Item level', 'Affixes'])}</section>
    <section><h2>Levels to craft at</h2><p>A gambled item is 5 levels below to 4 levels above you. From level 74 every gambled base gives four affixes. For +2 class skills on an amulet the item level is always high enough from level 93.</p><p>"Magic item" is the item level it needs for four affixes. "Gambled" is the item level of the result when you gamble the base.</p>${levelTable()}</section></div>
    <h2>Good to know</h2><ul><li>Required level = the highest among the affixes and the base, plus 10, plus 3 per affix. It never goes above 98.</li><li>A higher level is not always better. Rings crafted from level 80 to 83 can get 7-8% life steal, but not yet the 6% mana steal that makes them require level 96.</li><li>Exceptional and elite versions of the base work too, but need a higher item level for the same affix. Check a base in the <a href="#affixes">affix calculator</a>.</li><li>The magic item can have any affixes. They are lost.</li><li>Buy bases with <a href="#gambling">gambling</a>, or pick up magic ones from monsters of a high level.</li></ul>`;
  labelCells();
}
