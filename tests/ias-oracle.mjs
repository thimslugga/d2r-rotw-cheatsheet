/*
 * Differential test: our IAS engine against Warren1001's calculator (used only as an oracle; it has no licence).
 * Usage: node tests/ias-oracle.mjs <ias-warren checkout> <dir with node_modules/jsdom>
 */
import { createRequire } from 'node:module';
import { cpSync, mkdtempSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const [source, modules] = process.argv.slice(2).map((p) => resolve(p));
const { JSDOM } = createRequire(join(modules, 'x.js'))('jsdom');
const IAS = createRequire(import.meta.url)('../web/ias.js');

const work = mkdtempSync(join(tmpdir(), 'ias-oracle-'));
process.on('exit', () => rmSync(work, { recursive: true, force: true }));
for (const f of ['calculator.js', 'constants.js']) cpSync(join(source, f), join(work, f));
writeFileSync(join(work, 'package.json'), '{"type":"module"}');
const dom = new JSDOM(readFileSync(join(source, 'index.html'), 'utf8'), {
  url: 'http://localhost/',
});
Object.assign(globalThis, {
  window: dom.window,
  document: dom.window.document,
  location: dom.window.location,
});
// jsdom has no layout; the oracle uses offsetWidth to test visibility.
Object.defineProperty(window.HTMLElement.prototype, 'offsetWidth', {
  get() {
    return this.style.display === 'none' ? 0 : 1;
  },
});
const log = console.log;
console.log = () => {};
const constants = await import(pathToFileURL(join(work, 'constants.js')).href);
await import(pathToFileURL(join(work, 'calculator.js')).href);
window.dispatchEvent(new window.Event('load'));

const CLASS = {
  ama: 0,
  ass: 1,
  bar: 2,
  dru: 3,
  nec: 4,
  pal: 5,
  sor: 6,
  war: 11,
  a1: 7,
  a2: 8,
  a5b: 9,
  a5f: 10,
};
const FORM = { human: 0, bear: 1, wolf: 2 };
const SKILL = { Attack: 'Standard', Traps: 'Laying Traps', 'Dodge/Avoid/Evade': 'Dodge' };
const WC = new Map(
  [
    ['UNARMED', 'hth'],
    ['CLAW', 'ht1'],
    ['ONE_HANDED_SWINGING', '1hs'],
    ['ONE_HANDED_THRUSTING', '1ht'],
    ['TWO_HANDED_SWORD', '2hs'],
    ['TWO_HANDED_THRUSTING', '2ht'],
    ['TWO_HANDED', 'stf'],
    ['BOW', 'bow'],
    ['CROSSBOW', 'xbw'],
  ].map(([k, v]) => [constants.wt[k], v]),
);
const TYPE = { Polearm: 'pole', Spear: 'spea', Javelin: 'jave', Sword: 'swor', Axe: 'axe' };

const $ = (id) => document.getElementById(id);
function set(id, value) {
  const el = $(id);
  if (el.type === 'checkbox') el.checked = value;
  else el.value = String(value);
  if (el.tagName === 'SELECT' && el.value !== String(value)) return false;
  el.dispatchEvent(new window.Event('change'));
  return true;
}
const read = () =>
  [...$('tableContainer').querySelectorAll('table')].map((t) =>
    [...t.querySelectorAll('tr')]
      .slice(1)
      .map((r) => [...r.children].map((c) => c.textContent.trim())),
  );

/** Warren abbreviates series, for example "5+(3)+8". Reduce our full list by his rules before comparing. */
function pattern(h, skill) {
  if (h.length === 1) return `${h[0]}`;
  const last = h.at(-1);
  if (skill === 'Zeal' || h.length === 3)
    return (h[0] === h[1] ? [h[0], last] : [h[0], h[1], last]).join('+');
  if (h.length === 5 && h[1] === h[2]) return [h[0], h[1], last].join('+');
  if (h.length === 5) return (h[1] === h[3] ? h : [h[0], h[1], h[2], last]).join('+');
  return (h[1] === h[3] && h[2] === h[3] ? [h[0], h[1], last] : [h[0], h[1], h[2], last]).join('+');
}
const theirs = (text) => text.replace(/[()]/g, '');

const pool = new Map();
for (const w of constants.weaponsMap.values()) {
  const key = `${WC.get(w.type)}/${w.itemClass}/${w.WSM}`;
  if (!pool.has(key)) pool.set(key, w);
}
const ours = (w) => ({
  name: w.name,
  wsm: w.WSM,
  wc: WC.get(w.type),
  type: TYPE[w.itemClass] || '',
  thrown: w.canBeThrown(),
});

let cases = 0,
  rowsChecked = 0,
  known = 0;
const diffs = new Map();
const BUFFS = [
  {},
  { fanaticism: 20 },
  { burst: 13, holyFreeze: 5 },
  { decrepify: true },
  { werewolf: 25, frenzy: 20, purge: 7, cleave: 20, mirrored: 9, markOfBear: true },
  { maul: 12, chilled: true },
];
const LEVELS = {
  fanaticism: 'fanaticismLevel',
  burst: 'burstOfSpeedLevel',
  werewolf: 'werewolfLevel',
  maul: 'maulLevel',
  frenzy: 'frenzyLevel',
  purge: 'purgeLevel',
  holyFreeze: 'holyFreezeLevel',
  cleave: 'cleaveLevel',
  mirrored: 'mirroredBladesLevel',
};
const FLAGS = { decrepify: 'decrepify', chilled: 'chilled', markOfBear: 'markOfBear' };

function enter(cfg) {
  for (const [k, id] of Object.entries(LEVELS)) $(id).value = cfg.buffs[k] || 0;
  for (const [k, id] of Object.entries(FLAGS)) $(id).checked = Boolean(cfg.buffs[k]);
  $('primaryWeaponIAS').value = cfg.weaponIAS || 0;
  $('secondaryWeaponIAS').value = cfg.offhandIAS || 0;
  $('IAS').value = cfg.gearIAS || 0;
  $('chilled').dispatchEvent(new window.Event('change'));
}

/**
 * With two weapons sharing stats the oracle converts EIAS back to weapon IAS approximately, so its left column is
 * off by a few points. Fix every IAS value instead, let Fanaticism vary, and compare the first row (level 0).
 */
function compareForward(cfg) {
  enter(cfg);
  const oracle = theirs(read()[0][0][1]);
  const mine = pattern(IAS.tables(cfg)[0].now, cfg.skill);
  cases++;
  rowsChecked++;
  if (oracle === mine) return;
  const key = `${cfg.cls}/${cfg.form}/${cfg.skill} (two weapons, fixed IAS)`;
  if (!diffs.has(key))
    diffs.set(key, { n: 0, example: `${JSON.stringify(cfg)} oracle ${oracle} ours ${mine}` });
  diffs.get(key).n++;
}

function compare(cfg, variable) {
  enter(cfg);
  const oracle = read().map((t) => t.map(([v, f]) => [Number(v), theirs(f)]));
  const mine = IAS.tables(cfg, variable);
  cases++;
  // Whirlwind with two weapons adds a third table that averages the first two; it is derived, not a new result.
  const wanted = cfg.skill === 'Whirlwind' && cfg.offhand ? oracle.slice(0, 2) : oracle;
  if (!wanted.length) throw new Error(`oracle printed nothing for ${JSON.stringify(cfg)}`);
  for (const t of wanted) {
    rowsChecked += t.length;
    const same = mine.some((o) => {
      const top = Math.min(o.rows.at(-1).value, t.at(-1)[0]);
      const a = o.rows
        .filter((r) => r.value <= top)
        .map((r) => `${r.value}:${pattern(r.hits, cfg.skill)}`)
        .join();
      return (
        a ===
        t
          .filter(([v]) => v <= top)
          .map(([v, f]) => `${v}:${f}`)
          .join()
      );
    });
    if (same) continue;
    // The engine drops the Amazon/Sorceress start frame in wereform (D2MOO UNITS_GetFrameBonus); the oracle keeps it.
    if (cfg.form !== 'human' && ['ama', 'sor'].includes(cfg.cls) && cfg.skill === 'Attack') {
      known++;
      continue;
    }
    const key = `${cfg.cls}/${cfg.form}/${cfg.skill}${cfg.offhand ? ' (two weapons)' : ''}`;
    if (!diffs.has(key))
      diffs.set(key, {
        n: 0,
        example: `${cfg.weapon.name}[${cfg.weapon.wsm}] ${cfg.offhand ? `+ ${cfg.offhand.name}[${cfg.offhand.wsm}] ` : ''}${JSON.stringify(cfg.buffs)}\n    oracle ${JSON.stringify(t)}\n    ours   ${mine.map((o) => o.title + JSON.stringify(o.rows.map((r) => [r.value, pattern(r.hits, cfg.skill)]))).join('\n           ')}`,
      });
    diffs.get(key).n++;
  }
}

const isVisible = (id) => $(id).style.display !== 'none';
// Gear, main weapon and off-hand attack speed.
const FIXED_IAS = [
  [0, 0, 0],
  [20, 0, 40],
  [35, 40, 15],
  [60, 7, 0],
  [110, 45, 60],
];

/** Compare one pair of weapons. The Act 5 Frenzy mercenary shares the stats of both. */
function compareTwoWeapons(setup) {
  const { cls, skill } = setup;
  if (cls !== 'a5f' && (skill === 'Attack' || skill === 'Whirlwind')) {
    for (const buffs of BUFFS.slice(0, 5))
      for (const offhandIAS of [0, 40]) compare({ ...setup, buffs, offhandIAS }, 'gearIAS');
    return;
  }
  const before = $('tableVariableSelect').value;
  set('tableVariableSelect', 2);
  for (const buffs of BUFFS.filter((b) => !b.fanaticism && !b.maul))
    for (const [gearIAS, weaponIAS, offhandIAS] of FIXED_IAS)
      compareForward({ ...setup, buffs, gearIAS, weaponIAS, offhandIAS });
  set('tableVariableSelect', before);
}

function compareOffhands(setup) {
  const { cls, skill } = setup;
  for (const second of pool.values()) {
    const usable = cls === 'a5f' || IAS.canUse(cls, skill, ours(second), true);
    if (second.name === 'None' || !usable) continue;
    if (set('secondaryWeaponSelect', second.name))
      compareTwoWeapons({ ...setup, offhand: ours(second) });
  }
}

function compareWeapon(w, { cls, form, skill, dodge }) {
  const weapon = ours(w);
  if (!IAS.isPlayer(cls) && weapon.wc === 'hth') return;
  if (!dodge && !set('primaryWeaponSelect', w.name)) return;
  // The oracle lists bows for Zeal and Sacrifice.
  if (!IAS.canUse(cls, skill, { ...weapon, cls: null }) && weapon.wc !== 'hth') return;
  const pairable = isVisible('secondaryWeaponContainer');
  if (pairable) set('secondaryWeaponSelect', 'None');
  const setup = { cls, form, skill, weapon };
  // The oracle hides Maul for other classes.
  const buffsToTry = BUFFS.filter((buffs) => !buffs.maul || cls === 'dru');
  if (!IAS.needsOffhand(skill))
    for (const buffs of buffsToTry) compare({ ...setup, buffs }, dodge ? 'fanaticism' : 'gearIAS');
  if (pairable && form === 'human') compareOffhands(setup);
}

function compareSkill({ cls, form, skill }) {
  if (!set('skillSelect', SKILL[skill] || skill)) {
    diffs.set(`${cls}/${form}/${skill}: not offered by oracle`, {});
    return;
  }
  const dodge = skill === 'Dodge/Avoid/Evade';
  const gearOption = $('tableVariableSelect').options[1];
  if (!dodge) set('tableVariableSelect', gearOption.style.display === 'none' ? 3 : 1);
  for (const w of dodge ? [constants.weapons.NONE] : pool.values())
    compareWeapon(w, { cls, form, skill, dodge });
}

for (const [cls, id] of Object.entries(CLASS)) {
  set('characterSelect', id);
  for (const form of IAS.formsFor(cls)) {
    if (IAS.isPlayer(cls)) set('wereformSelect', FORM[form]);
    for (const skill of IAS.skillsFor(cls, form)) compareSkill({ cls, form, skill });
  }
}
log(
  `${cases} setups, ${rowsChecked} oracle rows, ${known} known wereform start-frame differences, ${diffs.size} class/form/skill groups differ`,
);
for (const [k, v] of diffs) log(`- ${k}: ${v.n ?? ''} ${v.example ?? ''}`);
process.exitCode = diffs.size ? 1 : 0;
