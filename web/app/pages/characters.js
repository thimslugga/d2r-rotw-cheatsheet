// Classes, leveling and mercenaries.

import { esc, main, num } from '../dom.js';
import {
  bullets,
  itemArt,
  numberCell,
  picture,
  row,
  section,
  table,
  textTable,
  withPicture,
} from '../html.js';
import { hint } from '../tooltips.js';
import { mercRules, mercWear } from './mercenary-rules.js';

export function classesPage() {
  main.innerHTML = `<h1>Classes</h1>
    <h2>Starting attributes and gains</h2><p>The last two columns show Life / Mana / Stamina: what each level gives, and what each point gives. Vitality gives life and stamina, Energy gives mana.</p>${table(
      ['Class', 'Str', 'Dex', 'Vit', 'Eng', 'Life', 'Mana', 'Per level', 'Per point'],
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
          numberCell(c.perPoint.join(' / ')),
        ]),
      ),
    )}
    <h2>Skill trees</h2><p>Choose a class to see its skills.</p>${table(
      ['Class', 'Trees'],
      D2.classes.map((c) =>
        row([`<a href="#skills/${c.name}">${c.name}</a>`, esc(c.tabs.join(', '))]),
      ),
    )}
    <h2>Warlock</h2>${bullets(D2.warlock)}<p>See the <a href="#skills/Warlock">Warlock's skills</a>.</p>
    <h2>Total points</h2><p>110 skill points: 98 from levels, 3 Den of Evil, 3 Radament, 6 Izual. 505 stat points: 490 from levels, 15 Lam Esen's Tome.</p>`;
}

export function levelingPage() {
  const run = D2.speedrun;
  main.innerHTML = `<h1>Leveling</h1><p>Where to level, and a fast route through each act. The <a href="#xp">Experience table</a> lists the points for every level. Map directions are under <a href="#acts">Acts, maps and waypoints</a>.</p>
    <div class="cols two">${section('Best places to level', textTable(D2.leveling.power, ['Level', 'Where']))}${section('Best act for your level', textTable(D2.leveling.bestAct, ['', 'Act 1', 'Act 2', 'Act 3', 'Act 4', 'Act 5']) + '<p>Offline, /players 8 gives the most experience.</p>')}</div>
    <h2>Fast route</h2><div class="cols two">${run.acts.map((a) => `<section><h3>${a.name}</h3><ol>${a.route.map((x) => `<li>${esc(x)}</li>`).join('')}</ol><p><b>Tips</b></p>${bullets(a.tips)}</section>`).join('')}</div>
    <div class="cols two">${section('What to shop for on the way', bullets(run.shop))}${section('General tips', bullets(run.tips))}</div>
    <h2>Sample builds</h2><ul>${run.builds.map(([n, t]) => `<li><b>${esc(n)}:</b> ${esc(t)}</li>`).join('')}</ul>`;
}

// Levels between you and a monster at which the penalty changes.
const FIRST_PENALTY = 6;
const LAST_PENALTY = 10;

/** The share of experience left for monsters this many levels away, at any level where it applies. */
function differenceTable() {
  const YOUNG = 24;
  const percent = (you, monster) => {
    const [factor, divisor] = XP.levelShare(you, monster);
    return numberCell(`${Math.round((100 * factor) / divisor)}%`);
  };
  const rows = [row(['Up to 5', numberCell('100%'), numberCell('100%')])];
  for (let gap = FIRST_PENALTY; gap <= LAST_PENALTY; gap++)
    rows.push(
      row([
        `${gap}${gap === LAST_PENALTY ? ' or more' : ''}`,
        percent(YOUNG, YOUNG - gap),
        percent(YOUNG, YOUNG + gap),
      ]),
    );
  return table(['Levels apart', 'Monster below you', 'Monster above you, until level 24'], rows);
}

export function experiencePage() {
  const total = D2.xp[D2.xp.length - 1][1];
  main.innerHTML = `<h1>Experience table</h1><p>What an area gives at your level is in the <a href="#xpcalc">Experience calculator</a>.</p>
    <h2>Level difference</h2><p>You keep this share of the experience. From level 25 on, a higher monster gives your level divided by its level: at level 80 a level 85 monster gives 94%.</p>${differenceTable()}
    <h2>Levels</h2><p>The rate is a second penalty, which starts at level 70. It applies on top of the level difference.</p>${table(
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
const gearPicture = (id, example) => {
  const name = id.slice('w:'.length);
  const own = [...D2.uniques, ...D2.sets.flatMap((set) => set.items)].find((i) => i.name === name);
  return id.startsWith('w:') ? itemArt(example) : own.art;
};
const gearList = (ids, example) =>
  `<div class="gallery">${ids
    .map((id) =>
      withPicture(gearPicture(id, example), hint(id, COLORS[id[0]], id.slice('w:'.length))),
    )
    .join('')}</div>`;

function mercenaryOf(act) {
  const { name } = D2.mercs.find((m) => m.act === act);
  return withPicture(itemArt(name), `<span class="nw">Act ${act}</span>`);
}

const mercGear = () =>
  `<h2>Gear</h2><p>Most builds hire the Act 2 mercenary: Might for damage, Holy Freeze to slow monsters. Life steal on the weapon or helm keeps a mercenary alive. Ethereal items suit them best, because their gear does not wear out. A Ral rune in Andariel's Visage makes up for its fire penalty. Runewords show an example base.</p>${table(
    ['Mercenary', 'Slot', 'To start with', 'Endgame'],
    D2.mercGear.map((g) =>
      row([
        mercenaryOf(g.act),
        esc(g.slot),
        gearList(g.start, g.example),
        gearList(g.best, g.example),
      ]),
    ),
    true,
  )}`;

const hireLevels = ({ difficulties }) =>
  Object.entries(difficulties)
    .map(([difficulty, level]) => `${difficulty} (${level})`)
    .join(', ');

/** One kind of mercenary: what it looks like, and the versions you can hire. */
const mercSection = (kinds) =>
  `<h2>Act ${kinds[0].act}: ${esc(kinds[0].name)}</h2><div class="merc">${picture(kinds[0].art)}${table(
    ['Skills', 'Hire in (from level)'],
    kinds.map((m) => row([esc(m.skills.join(', ')), hireLevels(m)])),
  )}</div>`;

export function mercsPage() {
  const acts = Object.values(Object.groupBy(D2.mercs, (m) => m.act));
  main.innerHTML = `<h1>Mercenaries</h1><p>RotW rules. In Reign of the Warlock Act 2 offers all six auras from Nightmare on. In LoD, Thorns, Holy Freeze and Might are Nightmare only, and Nightmare has only those three.</p>
    ${acts.map(mercSection).join('')}
    ${mercGear()}
    ${mercWear()}
    ${mercRules()}`;
}
