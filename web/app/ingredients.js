// Pictures of what goes into a cube recipe.

import { icon, itemArt, picture } from './html.js';

// Recipes that take a whole class of weapon show one of that class.
const EXAMPLES = { 'Blunt Weapon': 'Mace', Rod: 'Wand', 'Plated Boots': 'Greaves' };
const RUNE = /^(\w+) Runes?$/;
const GEM =
  /^(Chipped|Flawed|Standard|Flawless|Perfect) (Amethyst|Diamond|Emerald|Rub|Sapphire|Skull|Topaz)(?:y|ies|e?s)?$/;

function gemIcon([, quality, gem]) {
  const name = gem === 'Rub' ? 'ruby' : gem.toLowerCase();
  return icon(`gem-${name}_${quality === 'Standard' ? 'normal' : quality.toLowerCase()}`);
}

/** The picture of one ingredient such as "1 Magic Full Helm", or nothing when there is none. */
function ingredientPicture(text) {
  const name = text.replace(/^\d+ /, '').replace(/^Magic /, '');
  const gem = name.match(GEM);
  if (gem) return gemIcon(gem);
  const rune = name.match(RUNE);
  if (rune) return icon('rune-' + rune[1].toLowerCase());
  return picture(itemArt(EXAMPLES[name] || name));
}

/** A row of pictures, one per ingredient. A recipe with an ingredient that has none gets no row. */
export function ingredientPictures(recipe) {
  const pictures = recipe.split(' + ').map(ingredientPicture);
  if (!pictures.every(Boolean)) return '';
  return `<div class="parts">${pictures.map((p) => `<span>${p}</span>`).join('')}</div>`;
}
