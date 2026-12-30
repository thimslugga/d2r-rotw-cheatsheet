// Every skill of every class, with its values at a chosen level.

import { $, $$, esc, main } from '../dom.js';
import { bullets, numberCell, options, picture, row, table } from '../html.js';
import { save, state } from '../state.js';

const DEFAULTS = { cls: 'ama', level: 20 };
const LAST_LEVEL = 40;
// Shown next to the chosen level, to see how a skill grows.
const STEPS = [1, 10, 20, 30];
const TREES = 3;

const classOf = (skill) => D2.classes.find((c) => c.code === skill.cls);
const valueAt = (values, level) => values[level - 1] || '-';

const skillLink = (name) => `<a href="#skills/${encodeURIComponent(name)}">${esc(name)}</a>`;

const requirements = (skill) =>
  `Level ${skill.level}${skill.needs.length ? `, needs ${skill.needs.map(skillLink).join(' and ')}` : ''}`;

const levelTable = (skill, level) =>
  skill.rows.length
    ? table(
        [
          '',
          `<th class="n now">Level ${level}</th>`,
          ...STEPS.map((n) => `<th class="n">${n}</th>`),
        ],
        skill.rows.map(({ label, values }) =>
          row([
            esc(label),
            `<td class="n now">${esc(valueAt(values, level))}</td>`,
            ...STEPS.map((n) => numberCell(esc(valueAt(values, n)))),
          ]),
        ),
      )
    : '';

const synergies = (skill) =>
  skill.synergies.length ? `<h4>Each point in</h4>${bullets(skill.synergies)}` : '';

const everyLevel = (skill) =>
  skill.rows.length
    ? `<details data-skill="${esc(skill.name)}"><summary>All levels</summary></details>`
    : '';

const skillCard = (skill, level) =>
  `<article class="skill" id="${esc(skill.name)}"><div class="head">${picture(skill.art)}<div><h3>${esc(skill.name)}</h3><p class="dim">${requirements(skill)}</p></div></div><p>${esc(skill.text)}</p>${skill.fixed.length ? bullets(skill.fixed) : ''}${levelTable(skill, level)}${synergies(skill)}${everyLevel(skill)}</article>`;

/** The table of one skill at every level, made when a player opens it. */
const fullTable = (skill) =>
  table(
    ['Level', ...skill.rows.map(({ label }) => `<th class="n">${esc(label)}</th>`)],
    Array.from({ length: LAST_LEVEL }, (_, i) =>
      row([numberCell(i + 1), ...skill.rows.map(({ values }) => numberCell(esc(values[i])))]),
    ),
  );

function drawTrees({ cls, level }) {
  const { tabs } = D2.classes.find((c) => c.code === cls);
  $('#list').innerHTML = tabs
    .map(
      (name, i) =>
        `<h2>${esc(name)}</h2><div class="skills">${D2.skills
          .filter((s) => s.cls === cls && s.tree % TREES === i)
          .map((s) => skillCard(s, level))
          .join('')}</div>`,
    )
    .join('');
}

const levelOf = (text) => Math.min(LAST_LEVEL, Math.max(1, Math.floor(Number(text) || 1)));

/** Open the page at the skill of a link such as "#skills/Meteor". */
function showSkill(name) {
  const card = $$('.skill', main).find((c) => c.id === name);
  // The page scrolls to the top once it is open, so wait for that.
  if (card) requestAnimationFrame(() => card.scrollIntoView({ block: 'start' }));
}

export function skillsPage(query) {
  const inputs = (state.inputs.skills ||= { ...DEFAULTS });
  const wanted = D2.skills.find((s) => s.name === query);
  const wantedClass = D2.classes.find((c) => c.name === query) || (wanted && classOf(wanted));
  if (wantedClass) inputs.cls = wantedClass.code;
  main.innerHTML = `<h1>Skills</h1><p>All 240 class skills of patch 3.4, calculated from the game tables. The values count points in this one skill only, without the bonuses of other skills and gear. Levels above 20 come from + to skills.</p>
    <div class="bar"><label>Class <select name="cls">${options(
      D2.classes.map((c) => [c.code, c.name]),
      inputs.cls,
    )}</select></label><label>Skill level <input name="level" type="number" min="1" max="${LAST_LEVEL}" value="${esc(inputs.level)}"></label></div><div id="list"></div>
    <h2>Good to know</h2><ul><li>The bonuses from other skills count only points you spent, because levels from gear do not add to them.</li><li>Pets show their life in Hell. Their damage is left out when the game table does not give it for a level.</li><li>For how fast you cast see <a href="#breakpoints">Breakpoints</a>, for attack speed the <a href="#ias">attack speed calculator</a>, and to pay for your spells <a href="#mana">mana regeneration</a>.</li></ul>`;
  const draw = () => drawTrees({ cls: inputs.cls, level: levelOf(inputs.level) });
  $('.bar', main).addEventListener('input', (e) => {
    inputs[e.target.name] = e.target.value;
    draw();
    save();
  });
  $('#list').addEventListener(
    'toggle',
    (e) => {
      const box = e.target;
      if (!box.open || box.children.length > 1) return;
      const skill = D2.skills.find((s) => s.name === box.dataset.skill);
      box.insertAdjacentHTML('beforeend', fullTable(skill));
    },
    true,
  );
  draw();
  if (wanted) showSkill(wanted.name);
}
