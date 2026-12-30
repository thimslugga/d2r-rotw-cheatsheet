// Experience calculator: what a full clear of each area gives at your level.

import { $, esc, main, num } from '../dom.js';
import {
  checkField,
  numberField,
  onFormInput,
  savedInputs,
  selectField,
  wholeNumber,
} from '../forms.js';
import { numberCell, options, row, sameLabels, table } from '../html.js';
import { save } from '../state.js';

const DEFAULTS = {
  level: 85,
  difficulty: 'hell',
  players: '1',
  party: '1',
  bonus: 0,
  terror: false,
  event: 0,
  sort: 'clear',
};
const HIGHEST = 98;
// The areas of the Pandemonium Event open only with keys.
const FIRST_EVENT_AREA = 133;
const MOST_BONUS = 200;
const ROWS = 25;
const DIFFICULTIES = [
  ['normal', 'Normal'],
  ['nightmare', 'Nightmare'],
  ['hell', 'Hell'],
];
const SORTS = [
  ['clear', 'Experience per clear'],
  ['monster', 'Experience per monster'],
];
const COUNTS = sameLabels(['1', '2', '3', '4', '5', '6', '7', '8']);

/** The points between a level and the next one. */
const toNext = (level) => D2.xp[level - 1][1] - (level > 1 ? D2.xp[level - 2][1] : 0);

function readInputs(inputs) {
  const level = wholeNumber(inputs.level, 1, HIGHEST);
  const players = Number(inputs.players);
  const event = wholeNumber(inputs.event, 0, MOST_BONUS);
  return {
    level,
    rate: D2.xp[level - 1][2],
    players,
    party: Math.min(players, Number(inputs.party)),
    bonus: wholeNumber(inputs.bonus, 0, MOST_BONUS),
    terror: inputs.terror && {
      boost: D2.terror.boost,
      cap: D2.terror.bounds[inputs.difficulty][1],
      percent: D2.terror.xp + event,
    },
  };
}

/** Terror zones are fixed groups, so not every area can be one. */
const isOpen = (area, { terror }) =>
  area && area.id < FIRST_EVENT_AREA && (!terror || area.zone !== null);

/** Every area of the difficulty, the best first. */
function ranking({ difficulty, sort }, you) {
  return Object.entries(D2.xpAreas[difficulty])
    .map(([id, monsters]) => {
      const area = D2.areas.find((a) => a.id === Number(id));
      const count = monsters.reduce((sum, m) => sum + m.at(-1), 0);
      const clear = XP.perClear(monsters, you, D2.xpScale[difficulty]);
      return { area, count, clear, monster: clear / count };
    })
    .filter(({ area, clear }) => isOpen(area, you) && clear)
    .toSorted((a, b) => b[sort] - a[sort]);
}

const short = (n) => (n < 10 ? n.toFixed(1) : num(Math.round(n)));

const areaRow = ({ area, count, clear, monster }, need) =>
  row([
    `<td class="name">${esc(area.name)}</td>`,
    numberCell(area.act),
    numberCell(num(Math.round(count))),
    numberCell(num(Math.round(clear))),
    numberCell(short(monster)),
    numberCell(short(need / clear)),
  ]);

function drawResults(inputs) {
  const you = readInputs(inputs);
  const found = ranking(inputs, you);
  const need = toNext(you.level);
  const [best] = found;
  const terror = you.terror ? 'while they are terror zones' : 'outside terror zones';
  $('#list').innerHTML = found.length
    ? `<p class="answer">${esc(best.area.name)}: ${num(Math.round(best.clear))} per clear</p><p>Level ${you.level} needs ${num(need)} points to the next level. These are the best ${Math.min(ROWS, found.length)} areas ${terror}.</p>${table(
        ['Area', 'Act', 'Monsters', 'Per clear', 'Per monster', 'Clears for a level'],
        found.slice(0, ROWS).map((area) => areaRow(area, need)),
      )}`
    : '<p class="answer">Nothing here gives you experience</p>';
  save();
}

const formFields = (inputs) =>
  [
    numberField('level', 'Your level', { value: inputs.level, min: 1, max: HIGHEST }),
    selectField('difficulty', 'Difficulty', options(DIFFICULTIES, inputs.difficulty)),
    selectField('players', 'Players in the game', options(COUNTS, inputs.players)),
    selectField('party', 'Party members near you, with you', options(COUNTS, inputs.party)),
    numberField('bonus', 'Bonus from gear and shrine, in %', {
      value: inputs.bonus,
      max: MOST_BONUS,
    }),
    checkField('terror', 'Terror zone', inputs.terror),
    numberField('event', 'Extra terror zone bonus of an event, in %', {
      value: inputs.event,
      max: MOST_BONUS,
    }),
    selectField('sort', 'Best by', options(SORTS, inputs.sort)),
  ].join('');

export function experienceCalculatorPage() {
  const inputs = savedInputs('xpcalc', DEFAULTS);
  main.innerHTML = `<h1>Experience calculator</h1><p>What a full clear of each area gives you, for every monster in it. It cannot know how fast you kill, so compare the areas you clear in a similar time.</p><div class="form"></div><div id="list"></div>
    <h2>How it works</h2><ul><li>Champions give 3 times the experience of a normal monster. Berserkers, uniques, super uniques and all their minions give 5 times.</li><li>Each player in the game adds 50%. In a party each member near you adds another 35%, and the sum is shared by level. The calculator takes everyone to be at your level.</li><li>Monsters more than 5 levels below you give less. Champions count as 2 levels higher and uniques as 3, so they lose less. See the <a href="#xp">Experience table</a>.</li><li>In a terror zone the monsters are ${D2.terror.boost} levels above you, up to level ${D2.terror.bounds.hell[1]} in Hell, and give ${D2.terror.xp}% more. An event such as 22 Nights of Terror adds to that.</li><li>The numbers of monsters are averages. Heralds and the areas of the Pandemonium Event are left out.</li></ul>`;
  const form = $('.form');
  const draw = () => drawResults(inputs);
  form.innerHTML = formFields(inputs);
  onFormInput(form, inputs, { drawForm: draw, drawResults: draw });
  draw();
}
