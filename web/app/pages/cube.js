// Horadric Cube recipes.

import { esc } from '../dom.js';
import { framed, options, row, runeNames, table } from '../html.js';
import { ingredientPictures, itemPicture } from '../ingredients.js';
import { SEARCH_FIELD, filteredList, listShell, matches } from '../lists.js';

const isCraft = (group) => group.startsWith('Crafting');

/** One group of recipes. The last column is there only when a recipe adds something. */
function recipeTable(recipes) {
  const adds = recipes.some((r) => r.mods.length);
  return table(
    ['Put in', 'Get', ...(adds ? ['Adds'] : [])],
    recipes.map((r) =>
      row([
        ingredientPictures(r.in) + runeNames(r.in),
        framed(
          itemPicture(r.out),
          `<b${isCraft(r.group) ? ' class="crafted"' : ''}>${runeNames(r.out)}</b>${r.note ? ` <span class="tag">${r.note}</span>` : ''}`,
        ),
        ...(adds ? [r.mods.map(esc).join('<br>')] : []),
      ]),
    ),
    true,
  );
}

export function cubePage(query) {
  listShell(
    'Cube recipes and crafting',
    '<p>The recipes that are switched on in the current game data. Where a recipe takes any item of a kind, the picture shows an example.</p>',
  );
  const groups = [...new Set(D2.cube.map((c) => c.group))].toSorted();
  filteredList(
    `${SEARCH_FIELD}<label>Group <select name="g"><option value="">All</option>${options(groups.map((g) => [g, g]))}</select></label>`,
    (f) => {
      const rows = D2.cube.filter(
        (c) => matches(f.q, c.in, c.out, c.group, ...c.mods) && (!f.g || c.group === f.g),
      );
      const by = groups.filter((g) => rows.some((r) => r.group === g));
      const note = (g) =>
        isCraft(g)
          ? '<p class="dim">Works with the exceptional and elite versions of the base too. Crafted item level = half your level + half the item\'s level. Affixes at item level 1-30: 1 to 4, 31-50: 2 to 4, 51-70: 3 or 4, 71+: always 4.</p>'
          : '';
      return [
        by
          .map(
            (g) => `<h2>${esc(g)}</h2>${note(g)}${recipeTable(rows.filter((r) => r.group === g))}`,
          )
          .join(''),
        rows.length,
      ];
    },
    query,
  );
}
