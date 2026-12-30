// Pictures of what goes into a cube recipe.

import { icon, itemArt, picture } from './html.js';

// Recipes that take any item of a kind show one of that kind.
const EXAMPLES = {
  'Blunt Weapon': 'Mace',
  Rod: 'Wand',
  'Plated Boots': 'Greaves',
  Staff: 'Long Staff',
  Weapon: 'Long Sword',
  Sword: 'Long Sword',
  Armor: 'Plate Mail',
  'Torso Armor': 'Plate Mail',
  Shield: 'Large Shield',
};
// Words that do not change what the item looks like.
const CONDITION =
  /^(?:Fully Repaired(?: and Recharged)?|Low Quality|Normal|Exceptional|Elite|Unique|Rare|Set|Magic|Socketed) /;
const QUANTITY = /^\d+ (?=\D)/;
const RUNE = /^(\w+) Runes?$/;
const GEM =
  /^(Chipped|Flawed|Standard|Flawless|Perfect) (Amethyst|Diamond|Emerald|Rub|Sapphire|Skull|Topaz)(?:y|ies|e?s)?$/;

function gemIcon([, quality, gem]) {
  const name = gem === 'Rub' ? 'ruby' : gem.toLowerCase();
  return icon(`gem-${name}_${quality === 'Standard' ? 'normal' : quality.toLowerCase()}`);
}

/** The picture of an item such as "2 Magic Rings" or "Healing Potion (Any)", if there is one. */
export function itemPicture(text) {
  let name = text.replace(QUANTITY, '').replace(/ \(Any\)$/, '');
  while (CONDITION.test(name)) name = name.replace(CONDITION, '');
  const gem = name.match(GEM);
  if (gem) return gemIcon(gem);
  const rune = name.match(RUNE);
  if (rune) return icon('rune-' + rune[1].toLowerCase());
  const single = name.replace(/s$/, '');
  return picture(itemArt(EXAMPLES[name] || name) || itemArt(single));
}

/** A row of pictures, one per ingredient. A recipe with an ingredient that has none gets no row. */
export function ingredientPictures(recipe) {
  const pictures = recipe.split(' + ').map(itemPicture);
  if (!pictures.every(Boolean)) return '';
  return `<div class="parts">${pictures.map((p) => `<span>${p}</span>`).join('')}</div>`;
}
