// Rare ring calculator: community points, checks for impossible rings, and how rare the rolls are.

import { AFFIX_BASES } from '../affix-bases.js';
import { $, $$, esc, main, num } from '../dom.js';
import { fieldValue, numberField } from '../forms.js';
import { link, numberCell, options, row, table } from '../html.js';
import { save, state } from '../state.js';

const EXAMPLE = {
  fcr: 10,
  ar: 120,
  str: 15,
  life: 20,
  cold: 18,
  light: 27,
  skipPoison: false,
};
const RULES = [
  ['original', 'Original point table'],
  ['thirds', '66% and 33% of the best roll'],
  ['traderie', 'Traderie: with leech'],
];
const MOST_PER_SIDE = 3;
const LOW_LEVEL_DUEL = 30;
const ODDS_ITEM_LEVEL = 90;

const countsLeech = (inputs) => inputs.rule === 'traderie';

const statFields = (side, inputs) =>
  D2.ring.stats
    .filter((s) => s.side === side)
    .map((s) =>
      numberField(s.key, `${s.label} (max ${s.max})`, { value: inputs[s.key] || '', max: 200 }),
    )
    .join('');

const pointsRow = (stat, rule) => {
  if (stat.key === 'fcr')
    return row([stat.label, numberCell(stat.max), numberCell(stat.max), numberCell('-')]);
  const { one, half } = ITEMS.ringThresholds(stat, rule);
  return row([
    stat.label,
    numberCell(stat.max),
    numberCell(one + '+'),
    numberCell(`${half}-${one - 1}`),
  ]);
};

const pointsTable = (inputs) => {
  const leechRow = row([
    'Life and mana leech together',
    numberCell('8 / 6'),
    numberCell('6+ and 6'),
    numberCell('any other pair'),
  ]);
  return table(
    ['Stat', 'Best roll', '1 point', 'Half a point'],
    [
      ...D2.ring.stats.filter((s) => s.one).map((s) => pointsRow(s, inputs.rule)),
      ...(countsLeech(inputs) ? [leechRow] : []),
    ],
  );
};

const overTheMaximum = (score) => score.lines.filter((l) => l.over);
const hasTooManyAffixes = (score) =>
  score.prefixes > MOST_PER_SIDE || score.suffixes > MOST_PER_SIDE;

function warnings(score) {
  const over = overTheMaximum(score)
    .map((l) => `${l.value} ${esc(l.label.replace(' %', ''))} (max ${l.max})`)
    .join(' or ');
  return (
    (over
      ? `<p><b>Check the numbers:</b> a rare ring cannot roll ${over}. A crafted ring can, but this system is for rare rings.</p>`
      : '') +
    (hasTooManyAffixes(score)
      ? `<p><b>Check the numbers:</b> a rare ring has at most three suffixes and three prefixes. This one has ${score.suffixes} and ${score.prefixes}.${score.prefixes > MOST_PER_SIDE ? ' If your ring shows all four resistances, fill in all four, because All Resistances is one prefix.' : ''}</p>`
      : '')
  );
}

/** Required level and odds of the affix tiers behind the rolls, when a rare ring can have them. */
function rarity(score) {
  const base = AFFIX_BASES.find((b) => b.code === 'rin');
  const { prefixes, suffixes } = D2.affixes;
  const tiers = ITEMS.ringAffixes(score.lines, prefixes, suffixes, base);
  if (!tiers.every(Boolean)) return '';
  const level = Math.max(...tiers.map((t) => t.req));
  const chance = ITEMS.chance({
    base,
    quality: 'rare',
    ilvl: ODDS_ITEM_LEVEL,
    prefixes,
    suffixes,
    chosen: new Set(tiers.flatMap((t) => t.better)),
  });
  const duel =
    level <= LOW_LEVEL_DUEL
      ? ' That suits low-level duels (level 30 and under), which can raise the price a lot.'
      : '';
  return `<p>Required level ${level} from these stats.${duel} About 1 in ${num(Number((1 / chance).toPrecision(2)))} rare rings at item level 90 roll all of these tiers or better.</p>`;
}

function suitedFor(score) {
  const rolled = (...keys) => score.lines.some((l) => keys.includes(l.key));
  const caster = rolled('fcr');
  const melee = rolled('ar', 'll', 'min');
  if (caster && melee) return 'It has both cast rate and melee stats, so it suits hybrid builds.';
  if (caster) return 'Cast rate without melee stats: a caster ring.';
  return melee ? 'Melee stats without cast rate: a melee ring.' : '';
}

function scoreTable(score, withLeech) {
  const isLeech = (l) => l.one === undefined;
  const rows = score.lines.map((l) =>
    row([
      l.label,
      numberCell(l.value),
      numberCell(Math.min(100, Math.round((100 * l.value) / l.max)) + '%'),
      numberCell(isLeech(l) && withLeech ? 'see leech' : l.points),
    ]),
  );
  if (withLeech && score.lines.some((l) => l.key === 'll' || l.key === 'ml'))
    rows.push(
      row(['Leech (needs both life and mana)', '<td></td>', '<td></td>', numberCell(score.leech)]),
    );
  return table(['Stat', 'Roll', 'Of best', 'Points'], rows);
}

function verdict(score, withLeech) {
  if (!score.lines.length) return '<p>Enter at least one stat.</p>';
  if (!ITEMS.ringIsPossible(score))
    return `<p class="answer">No rare ring can have these stats</p>${warnings(score)}`;
  const [, words] = D2.ring.verdicts.find(([least]) => score.total >= least);
  return `<p class="answer">${score.total} ${score.total === 1 ? 'point' : 'points'}: ${words}</p>
    ${scoreTable(score, withLeech)}<p>${suitedFor(score)}</p>${rarity(score)}`;
}

/** Say how many affixes are used, and close the empty fields of a side that is full. */
function limitFields(inputs, score) {
  const full = ITEMS.ringFullStats(inputs, D2.ring.stats);
  for (const { key } of D2.ring.stats) $(`[name=${key}]`, main).disabled = full.includes(key);
  const used = (count) =>
    `${count} of ${MOST_PER_SIDE} used.${count >= MOST_PER_SIDE ? ' Clear one to enter another.' : ''}`;
  $('#suffixes').textContent = used(score.suffixes);
  $('#prefixes').textContent = used(score.prefixes);
}

function drawResults(inputs) {
  const { rule, skipPoison } = inputs;
  const score = ITEMS.ringScore(inputs, D2.ring.stats, { rule, skipPoison });
  limitFields(inputs, score);
  $('#points').innerHTML = pointsTable(inputs);
  $('#list').innerHTML = verdict(score, countsLeech(inputs));
  save();
}

export function ringPage() {
  // Only a first visit gets the example: a cleared ring stays empty.
  const inputs = (state.inputs.ring ||= { ...EXAMPLE });
  if (!RULES.some(([id]) => id === inputs.rule)) inputs.rule = RULES[0][0];
  main.innerHTML = `<h1>Rare ring calculator</h1><p>Scores a rare ring by the community point system: each wanted stat gives 1 point for a high roll and half a point for a middle roll, up to 6. A rare ring has at most three suffixes and three prefixes. Enter the numbers as the ring shows them.</p>
    <h2>Suffixes</h2><p id="suffixes" class="dim"></p><div class="form pairs">${statFields('suffix', inputs)}</div><h2>Prefixes</h2><p id="prefixes" class="dim"></p><div class="form pairs">${statFields('prefix', inputs)}</div>
    <div class="bar"><label>Rule <select name="rule">${options(RULES, inputs.rule)}</select></label><label><input name="skipPoison" type="checkbox"${inputs.skipPoison ? ' checked' : ''}> Do not count Poison Resist (common in PvP)</label><button id="clear">Clear ring</button></div><div id="list" aria-live="polite"></div>
    <h2>Points table</h2><div id="points"></div><p>Everything else, such as leech alone, Maximum Damage, Magic Find or gold, scores nothing but still uses up a prefix or suffix. Good suffixes are the hard part: aim for three, such as Faster Cast Rate, Strength and Life.</p>
    <p>The points grade rings for PvP, and that is why leech, Magic Find and Gold Find are missing. Most players fight monsters, where those stats do not lower what a ring is worth. The Traderie rule counts leech.</p>
    <p class="dim">Points are where pricing starts. They grade the rolls and ignore whether the stats fit together. A 3-point ring that one build needs can sell for more than a mixed 5-point ring. Sources: ${link('https://us.forums.blizzard.com/en/d2r/t/general-guide-to-ring-valuation/162050', 'Blizzard forum guide')}, ${link('https://diablo2.io/forums/rare-ring-guide-ladder-t883855.html', 'diablo2.io guide')}, ${link('https://traderie.com/diablo2resurrected/guides/5-point-rings', 'Traderie guide')}.</p>`;
  const draw = () => drawResults(inputs);
  $$('.form, .bar', main).forEach((part) =>
    part.addEventListener('input', (e) => {
      inputs[e.target.name] = fieldValue(e.target);
      draw();
    }),
  );
  $('#clear').addEventListener('click', () => {
    D2.ring.stats.forEach((s) => delete inputs[s.key]);
    $$('.form input').forEach((field) => (field.value = ''));
    draw();
  });
  draw();
}
