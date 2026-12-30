// The sidebar, and the page behind each address.

import { $, $$ } from './dom.js';
import { icon, options } from './html.js';
import { changelogPage, glossaryPage, toolsPage } from './pages/about.js';
import { actsPage } from './pages/acts.js';
import { affixesPage } from './pages/affixes.js';
import { attackSpeedPage } from './pages/attack-speed.js';
import { basesPage } from './pages/bases.js';
import { blockPage } from './pages/block.js';
import { breakpointsPage } from './pages/breakpoints.js';
import { classesPage, experiencePage, levelingPage, mercsPage } from './pages/characters.js';
import { battlenetPage, steamPage } from './pages/clients.js';
import { craftingPage } from './pages/crafting.js';
import { cubePage } from './pages/cube.js';
import { defensePage } from './pages/defense.js';
import { dropsPage } from './pages/drops.js';
import { experienceCalculatorPage } from './pages/experience.js';
import { hitPage } from './pages/hit.js';
import {
  beltsPage,
  charmsPage,
  gemsPage,
  keysPage,
  organsPage,
  shardsPage,
  statuesPage,
  tokensPage,
} from './pages/materials.js';
import { keepersPage } from './pages/keepers.js';
import { manaPage } from './pages/mana.js';
import { looksPage } from './pages/looks.js';
import { mechanicsPage } from './pages/mechanics.js';
import { magicFindGearPage } from './pages/magic-find-gear.js';
import { magicFindPage } from './pages/magic-find.js';
import { oddsPage } from './pages/odds.js';
import { questsPage } from './pages/quests.js';
import { quickPage } from './pages/quick.js';
import { ringPage } from './pages/ring.js';
import { rotwPage } from './pages/rotw.js';
import { runeFarmingPage } from './pages/rune-farming.js';
import { runewordBasesPage } from './pages/runeword-bases.js';
import { runesPage } from './pages/runes.js';
import { runewordsPage } from './pages/runewords.js';
import { setsPage } from './pages/sets.js';
import { skillsPage } from './pages/skills.js';
import { farmingPage, gamblingPage, vendorsPage } from './pages/sources.js';
import { staffModsPage } from './pages/staff-mods.js';
import { uniquesPage } from './pages/uniques.js';
import {
  ancientsPage,
  clonePage,
  holidaysPage,
  pandemoniumPage,
  shrinesPage,
  terrorPage,
} from './pages/world.js';
import { hideTip } from './tooltips.js';

// [page, name, optional abbreviations]
const NAV = [
  ['', [['quick', 'Quick reference']]],
  [
    'Character Classes',
    [
      ['classes', 'Classes'],
      ['skills', 'Skills'],
      ['leveling', 'Leveling'],
      ['xp', 'Experience table', 'XP'],
      ['breakpoints', 'Breakpoints', 'FCR, FHR, FBR'],
      ['mechanics', 'Combat mechanics', 'CB, OW, DS'],
      ['mercs', 'Mercenaries'],
    ],
  ],
  [
    'Acts and Quests',
    [
      ['acts', 'Acts, maps and waypoints'],
      ['quests', 'Quests and rewards'],
      ['shrines', 'Shrines'],
      ['terror', 'Terror zones', 'TZs'],
      ['clone', 'Diablo Clone Event'],
      ['pandemonium', 'Pandemonium Event'],
      ['ancients', 'Colossal Ancients Event'],
      ['holidays', 'Holiday Events'],
    ],
  ],
  [
    'Items',
    [
      ['items', 'Base items'],
      ['looks', 'Armor looks'],
      ['uniques', 'Unique items'],
      ['sets', 'Set items'],
      ['charms', 'Charms'],
      ['gems', 'Gems'],
      ['runes', 'Runes'],
      ['tokens', 'Token of Absolution'],
      ['keys', 'Keys'],
      ['organs', 'Organs'],
      ['statues', 'Ancient statues'],
      ['shards', 'Worldstone Shards'],
      ['runewords', 'Runewords'],
      ['runebases', 'Runeword bases'],
      ['cube', 'Cube recipes and crafting'],
      ['crafting', 'Crafting guide'],
      ['keep', 'Magic and rare items to keep'],
      ['belts', 'Belts and potion slots'],
      ['drops', 'Magic Find and drops', 'MF'],
      ['mfgear', 'Magic Find gear'],
      ['farming', 'Item farming'],
      ['runefarming', 'Rune farming'],
      ['vendors', 'Vendor shopping'],
      ['gambling', 'Gambling'],
    ],
  ],
  [
    'Calculators',
    [
      ['mf', 'Magic Find calculator', 'MF'],
      ['odds', 'Drop odds'],
      ['xpcalc', 'Experience calculator', 'XP'],
      ['mana', 'Mana regeneration calculator', 'MPS'],
      ['ias', 'Attack speed calculator', 'IAS, EIAS'],
      ['hit', 'Chance to hit calculator', 'AR'],
      ['block', 'Chance to block calculator'],
      ['affixes', 'Affix calculator', 'magic, rare, crafted'],
      ['staffmods', 'Staff mod calculator'],
      ['ring', 'Rare ring calculator'],
      ['defense', 'Item defense calculator'],
    ],
  ],
  [
    'Clients',
    [
      ['battlenet', 'Battle.net'],
      ['steam', 'Steam'],
    ],
  ],
  [
    'Extra',
    [
      ['rotw', 'Reign of the Warlock', 'RotW'],
      ['glossary', 'Glossary'],
      ['changelog', 'Changelog'],
      ['tools', 'Third-party tools and services'],
    ],
  ],
];

/** Every page in the sidebar, in order. */
export const PAGE_LINKS = NAV.flatMap(([, pages]) =>
  pages.map(([id, name, short]) => ({ id, name, short })),
);

const PAGES = {
  quick: quickPage,
  classes: classesPage,
  skills: skillsPage,
  leveling: levelingPage,
  xp: experiencePage,
  breakpoints: breakpointsPage,
  mechanics: mechanicsPage,
  mercs: mercsPage,
  acts: actsPage,
  quests: questsPage,
  shrines: shrinesPage,
  terror: terrorPage,
  clone: clonePage,
  pandemonium: pandemoniumPage,
  ancients: ancientsPage,
  holidays: holidaysPage,
  items: basesPage,
  looks: looksPage,
  uniques: uniquesPage,
  sets: setsPage,
  charms: charmsPage,
  gems: gemsPage,
  runes: runesPage,
  tokens: tokensPage,
  keys: keysPage,
  organs: organsPage,
  statues: statuesPage,
  shards: shardsPage,
  runewords: runewordsPage,
  runebases: runewordBasesPage,
  cube: cubePage,
  crafting: craftingPage,
  keep: keepersPage,
  belts: beltsPage,
  drops: dropsPage,
  mfgear: magicFindGearPage,
  farming: farmingPage,
  runefarming: runeFarmingPage,
  vendors: vendorsPage,
  gambling: gamblingPage,
  mf: magicFindPage,
  odds: oddsPage,
  xpcalc: experienceCalculatorPage,
  mana: manaPage,
  ias: attackSpeedPage,
  hit: hitPage,
  block: blockPage,
  affixes: affixesPage,
  staffmods: staffModsPage,
  ring: ringPage,
  defense: defensePage,
  battlenet: battlenetPage,
  steam: steamPage,
  rotw: rotwPage,
  glossary: glossaryPage,
  changelog: changelogPage,
  tools: toolsPage,
};
// Links to pages from before they were renamed or merged.
const MOVED = {
  areas: 'acts',
  bases: 'items',
  help: 'tools',
  identify: 'items',
  news: 'changelog',
  shopping: 'vendors',
  speedrun: 'leveling',
};

const sidebarLink = ([id, name, short]) =>
  `<a href="#${id}">${name}${short ? ` <small>${short}</small>` : ''}</a>`;

const sidebar = () =>
  NAV.map(
    ([group, pages]) => (group ? `<h2>${group}</h2>` : '') + pages.map(sidebarLink).join(''),
  ).join('');

/** The menu that replaces the sidebar on small screens. */
const jumpMenu = () =>
  NAV.map(([group, pages]) =>
    group ? `<optgroup label="${group}">${options(pages)}</optgroup>` : options(pages),
  ).join('');

/** The filter text in an address, or nothing when the link is malformed. */
function decodeQuery(text) {
  try {
    return decodeURIComponent(text);
  } catch {
    return '';
  }
}

function markCurrent(page) {
  $$('#nav a').forEach((a) => {
    if (a.hash === '#' + page) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  });
  $('#jump').value = page;
  document.title = `${$('h1').textContent} - D2R Cheat Sheet`;
}

/** Show the page of an address such as "#uniques/Shako". */
function openPage() {
  const [id, ...rest] = location.hash.slice(1).split('/');
  // The skip link leads to the content of the page that is already open.
  if (id === 'main') return;
  if (Object.hasOwn(MOVED, id)) {
    location.replace('#' + [MOVED[id], ...rest].join('/'));
    return;
  }
  const page = Object.hasOwn(PAGES, id) ? id : 'quick';
  hideTip();
  PAGES[page](decodeQuery(rest.join('/')));
  markCurrent(page);
  scrollTo(0, 0);
}

export function initNavigation() {
  $('.brand').insertAdjacentHTML('afterbegin', icon('rune-ber'));
  $('#version').textContent = `Patch ${D2.season.patch}, Season ${D2.season.ladder}`;
  $('#nav').innerHTML = sidebar();
  $('#jump').innerHTML = jumpMenu();
  $('#jump').addEventListener('change', (e) => {
    location.hash = e.target.value;
  });
  addEventListener('hashchange', openPage);
  openPage();
}
