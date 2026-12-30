// What helps a mercenary, how it levels, and when it can wear its gear.

import { AFFIX_BASES } from '../affix-bases.js';
import { esc } from '../dom.js';
import { numberCell, row, section, table, withPicture } from '../html.js';

const wearRow = ({ act, code, levels }) => {
  const base = AFFIX_BASES.find((b) => b.code === code);
  return row([
    withPicture(base.art, esc(base.name)),
    numberCell(`Act ${act}`),
    numberCell(base.str),
    numberCell(base.dex),
    ...levels.map((level) => numberCell(level ?? 'never')),
  ]);
};

export const mercWear = () =>
  `<h2>When they can wear it</h2><p>The mercenary level at which Strength, Dexterity and level are enough for the base, without help from other items. A runeword can need a higher level. Mercenaries stop at level 98.</p>${table(
    ['Base', 'Mercenary', 'Str', 'Dex', 'Level', 'Ethereal'],
    D2.mercWear.map(wearRow),
  )}`;

export const mercRules = () =>
  `<div class="cols two">${section(
    'What helps them',
    `<ul><li>A mercenary has the same stats at a level whichever difficulty you hire it in. Hire for the skills, not the difficulty.</li><li>+ to All Skills raises their skills. Amazon skills also help the Act 1 mercenary, and Barbarian skills the Act 5 one.</li><li>Ethereal gear never wears out on them.</li><li>Their Magic Find is added to yours when they kill.</li><li>They deal 50% of their damage to bosses in Normal, 35% in Nightmare and 25% in Hell.</li><li>Prime Evils hit them for double damage.</li></ul>`,
  )}${section(
    'Experience and revival',
    `<ul><li>Their own kills give them full experience, up to 1/64 of a level each.</li><li>Your kills give them about a third.</li><li>Kills by your party members give them nothing.</li><li>They cannot pass your own level.</li><li>Reviving costs more with their level, up to 50,000 gold.</li></ul>`,
  )}</div>`;
