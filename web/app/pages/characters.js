// Classes, leveling and mercenaries.

import { esc, main, num } from '../dom.js';
import { bullets, numberCell, row, section, table, textTable } from '../html.js';
import { hint } from '../tooltips.js';

export function classesPage() {
  main.innerHTML = `<h1>Classes</h1>
    <h2>Starting attributes and gains</h2>${table(
      [
        'Class',
        'Str',
        'Dex',
        'Vit',
        'Eng',
        'Life',
        'Mana',
        'Life / Mana / Stamina per level',
        'Life per Vit',
        'Mana per Eng',
        'Stamina per Vit',
        'Skill trees',
      ],
      D2.classes.map((c) =>
        row([
          `<b>${c.name}</b>`,
          numberCell(c.str),
          numberCell(c.dex),
          numberCell(c.vit),
          numberCell(c.int),
          numberCell(c.life),
          numberCell(c.mana),
          numberCell(c.perLevel.join(' / ')),
          ...c.perPoint.map(numberCell),
          esc(c.tabs.join(', ')),
        ]),
      ),
    )}
    <h2>Total points</h2><p>110 skill points: 98 from levels, 3 Den of Evil, 3 Radament, 6 Izual. 505 stat points: 490 from levels, 15 Lam Esen's Tome.</p>`;
}

export function levelingPage() {
  const total = D2.xp[D2.xp.length - 1][1],
    run = D2.speedrun;
  main.innerHTML = `<h1>Leveling</h1><p>Where to level, a fast route through each act, and the experience every level needs. Map directions are under <a href="#acts">Acts, maps and waypoints</a>.</p>
    <div class="cols two">${section('Best places to level', textTable(D2.leveling.power, ['Level', 'Where']))}${section('Best act for your level', textTable(D2.leveling.bestAct, ['', 'Act 1', 'Act 2', 'Act 3', 'Act 4', 'Act 5']) + '<p>Offline, /players 8 gives the most experience.</p>')}</div>
    <h2>Fast route</h2><div class="cols two">${run.acts.map((a) => `<section><h3>${a.name}</h3><ol>${a.route.map((x) => `<li>${esc(x)}</li>`).join('')}</ol><p><b>Tips</b></p>${bullets(a.tips)}</section>`).join('')}</div>
    <div class="cols two">${section('What to shop for on the way', bullets(run.shop))}${section('General tips', bullets(run.tips))}</div>
    <h2>Sample builds</h2><ul>${run.builds.map(([n, t]) => `<li><b>${esc(n)}:</b> ${esc(t)}</li>`).join('')}</ul>
    <h2>Experience points (XP)</h2><p>The rate is the share of monster experience you keep at that level, before the level difference penalty.</p>${table(
      ['Level', 'To next level', 'Total for next level', 'Share of level 99', 'Rate'],
      D2.xp.map(([l, t, rate], i) =>
        row([
          numberCell(l),
          numberCell(num(t - (i ? D2.xp[i - 1][1] : 0))),
          numberCell(num(t)),
          numberCell(((100 * t) / total).toFixed(l < 60 ? 4 : 1) + '%'),
          numberCell(((100 * rate) / 1024).toFixed(rate < 100 ? 2 : 0) + '%'),
        ]),
      ),
    )}`;
}

const COLORS = { w: 'runeword', u: 'unique', s: 'set' };
const gearList = (ids) =>
  ids.map((id) => hint(id, COLORS[id[0]], id.slice('w:'.length))).join(', ');

const mercGear = () =>
  `<h2>Gear</h2><p>Most builds hire the Act 2 mercenary: Might for damage, Holy Freeze to slow monsters. Life steal on the weapon or helm keeps a mercenary alive. Ethereal items suit them best, because their gear does not wear out. A Ral rune in Andariel's Visage makes up for its fire penalty.</p>${table(
    ['Act', 'Slot', 'To start with', 'Endgame'],
    D2.mercGear.map((g) =>
      row([numberCell(g.act), esc(g.slot), gearList(g.start), gearList(g.best)]),
    ),
  )}`;

export function mercsPage() {
  main.innerHTML = `<h1>Mercenaries</h1><p>RotW rules. In Reign of the Warlock Act 2 offers all six auras from Nightmare on. In LoD, Thorns, Holy Freeze and Might are Nightmare only, and Nightmare has only those three.</p>${table(
    ['Act', 'Mercenary', 'Skills', 'Hire in (from level)'],
    D2.mercs.map((m) =>
      row([
        numberCell(m.act),
        m.name,
        esc(m.skills.join(', ')),
        Object.entries(m.difficulties)
          .map(([d, l]) => `${d} (${l})`)
          .join(', '),
      ]),
    ),
  )}
    ${mercGear()}`;
}
