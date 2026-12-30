// Shrines, terror zones and the event bosses.

import { esc, main } from '../dom.js';
import { eventStatus, eventTime, runningEvents } from '../events.js';
import {
  bullets,
  immune,
  itemTable,
  link,
  numberCell,
  row,
  table,
  picture,
  withPicture,
} from '../html.js';
import { uniqueCards } from '../item-lists.js';

const eventAreaRow = (id) => {
  const area = D2.areas.find((a) => a.id === id);
  return row([
    `<td class="name">${esc(area.name)}</td>`,
    numberCell(area.levels[2]),
    area.immune.length ? immune(area.immune) : 'none',
  ]);
};

/** The areas an event keeps terrorized all day. */
const eventAreas = ({ areas }) =>
  `<h3>Terror zones that stay active</h3>${table(
    ['Area', 'Hell level', 'Immune in Hell'],
    areas.map(eventAreaRow),
    true,
  )}<p class="dim">Blizzard does not name the areas. This list follows community trackers. Immunities are from the normal monster list. Bosses, their minions and the waves in the Throne of Destruction can add more.</p>`;

const holiday = (event) =>
  `<h2>${esc(event.name)}</h2><p><b>${eventStatus(event)}.</b> From ${eventTime(event.start)} to ${eventTime(event.end)}.</p>
    <h3>What it adds</h3>${bullets(event.adds)}<p>${link(event.url, "Blizzard's announcement")}</p>${eventAreas(event)}`;

export function holidaysPage() {
  main.innerHTML = `<h1>Holiday Events</h1><p>Blizzard turns these on for a few weeks. They run by themselves in online games, so you do not have to start anything.</p>${D2.events.map(holiday).join('')}`;
}

const zoneTotal = (ids, what) => ids.reduce((sum, id) => sum + (D2.population[id]?.[what] || 0), 0);

const zoneRow = (ids) => {
  // Tal Rasha's Tomb has seven ids but one entry.
  const areas = ids.map((id) => D2.areas.find((a) => a.id === id)).filter(Boolean);
  // An entrance such as the Forgotten Tower belongs to its zone but has no monsters.
  const levels = areas.filter((a) => a.levels).map((a) => a.levels[2]);
  const range = new Set([Math.min(...levels), Math.max(...levels)]);
  return row([
    numberCell(areas[0].act),
    esc(areas.map((a) => a.name).join(', ')),
    numberCell([...range].join('-')),
    ...['monsters', 'packs'].map((what) => numberCell(Math.round(zoneTotal(ids, what)))),
    immune([...new Set(areas.flatMap((a) => a.immune))]),
  ]);
};

export function shrinesPage() {
  const time = (s) => {
    if (!s) return '-';
    return s < 60 ? `${s} s` : `${Math.floor(s / 60)} min${s % 60 ? ` ${s % 60} s` : ''}`;
  };
  main.innerHTML = `<h1>Shrines</h1><p>You can have one timed shrine at a time. Another shrine or a curse replaces it. Touching a shrine also removes a curse from you. The pictures show the symbol that floats above a shrine. Those shown as a plain rock have no symbol and look alike. The stone below differs from act to act.</p><div class="shrines">${table(
    ['Shrine', 'Effect', 'Lasts', 'Works again after'],
    D2.shrines.map((s) =>
      row([
        withPicture(s.art, `<b>${esc(s.name)}</b>`),
        esc(s.effect),
        numberCell(time(s.lasts)),
        numberCell(s.reset ? time(s.reset) : 'never'),
      ]),
    ),
  )}</div>`;
}

export function terrorPage() {
  const t = D2.terror,
    cap = (s) => s[0].toUpperCase() + s.slice(1);
  main.innerHTML = `<h1>Terror zones</h1><p>A new group every ${t.minutes} minutes. Monsters are ${t.boost} levels above your level and give ${t.xp}% more experience, within these monster level limits: ${Object.entries(
    t.bounds,
  )
    .map(([d, b]) => `${cap(d)} ${b.join('-')}`)
    .join(', ')}.</p>
    ${runningEvents()
      .map(
        (e) =>
          `<p id="event"><b>${esc(e.name)}</b> is running, and ${e.areas.length} areas are terror zones all day. See <a href="#holidays">Holiday Events</a>.</p>`,
      )
      .join('')}
    <h2>Groups</h2><p>Monsters and packs are averages for Hell, counted without the terror zone. Packs are champions, uniques and super uniques.</p>${table(
      ['Act', 'Areas', 'Hell level', 'Monsters', 'Packs', 'Immune in Hell'],
      D2.zones.map(zoneRow),
      true,
    )}
    <h2>Heralds of Terror</h2><p>Hell only. Any kill in a terror zone can call one, and each one that spawns raises the next tier. Lightning strikes the corpse 5 seconds before it arrives.</p>${table(
      ['Tier', 'Extra life', 'Extra damage', 'Minions', 'Modifiers'],
      t.tiers.map((r, i) =>
        row([
          numberCell(i + 1),
          numberCell(r[0] + '%'),
          numberCell(r[1] + '%'),
          numberCell(r[2]),
          numberCell(r[3]),
        ]),
      ),
    )}
    <p>To terrorize a whole act yourself, use a <a href="#shards">Worldstone Shard</a>.</p>`;
}

export function clonePage() {
  main.innerHTML = `<h1>Diablo Clone Event</h1>${picture(D2.itemArt['Diablo Clone'])}<p>A stronger Diablo that drops Annihilus. Hell only.</p>
    <h2>How to call him</h2>${withPicture(D2.itemArt['Stone of Jordan'], `<ul><li><b>Offline:</b> sell one Stone of Jordan to a vendor. He replaces the next super unique you meet.</li><li><b>Online:</b> Stones of Jordan sold across the region move the messages below. After the last one, he replaces the next super unique you meet.</li></ul>`)}
    <h2>Messages, in order</h2><ol>${D2.farming.cloneMessages.map((m) => `<li>${esc(m)}</li>`).join('')}</ol><p>Type /uberdiablo in chat for the current stage.</p>
    <h2>Reward</h2>${uniqueCards((u) => u.name === 'Annihilus')}`;
}

/** The bosses of an event, side by side. */
const bossPictures = (names) =>
  `<div class="bosses">${names.map((name) => picture(D2.itemArt[name])).join('')}</div>`;

/** A key with its act on one line. */
const unbroken = ([boss, act, key]) => [boss, act.replace(' ', '\u00a0'), key];

export function pandemoniumPage() {
  const { keys, organs } = D2.farming.pandemonium;
  main.innerHTML = `<h1>Pandemonium Event</h1>${bossPictures(['Uber Mephisto', 'Uber Diablo', 'Uber Baal'])}<p>Uber Mephisto, Uber Diablo and Uber Baal, all three in Uber Tristram. They drop the Hellfire Torch. Hell only.</p>
    <h2>How to open it</h2>${withPicture(D2.itemArt['Key of Terror'], '<ul><li><b>Three keys:</b> cube one of each in Harrogath to open one random portal. How often they drop is under <a href="#keys">Keys</a>.</li><li><b>Three organs:</b> cube one of each in Harrogath to open Uber Tristram. The bosses behind the portals drop them. See <a href="#organs">Organs</a>.</li></ul>')}
    <h2>Steps, in order</h2><ol><li>Collect the keys: three of each kind open all three portals.</li><li>Cube one of each key. Kill the boss behind the portal and take its organ.</li><li>Do this for every portal, until you have three different organs.</li><li>Cube the organs and enter Uber Tristram.</li><li>Kill Uber Mephisto, Uber Diablo and Uber Baal.</li></ol>
    <h2>Who drops what</h2><div class="cols two"><section><h3>Keys</h3>${itemTable(keys.map(unbroken), ['Kill', 'In', 'Get'])}</section><section><h3>Organs</h3>${itemTable(organs, ['Portal', 'Boss', 'Get'])}</section></div>
    <h2>Reward</h2>${uniqueCards((u) => u.name === 'Hellfire Torch')}`;
}

const jewelTable = (rows) =>
  table(
    ['Killed last', 'Jewel'],
    rows.map(([boss, jewels]) =>
      row([
        withPicture(D2.itemArt[boss], esc(boss)),
        jewels
          .split(', ')
          .map((jewel) => withPicture(D2.itemArt[jewel], esc(jewel)))
          .join(''),
      ]),
    ),
  );

export function ancientsPage() {
  const { statues, colossalJewels } = D2.farming;
  main.innerHTML = `<h1>Colossal Ancients Event</h1>${bossPictures(colossalJewels.map(([boss]) => boss))}<p>Talic, Korlic and Madawc in the Colossal Summit. They drop Colossal Jewels. Hell only, Reign of the Warlock.</p>
    <h2>How to open it</h2>${withPicture(D2.itemArt[statues[0][1]], `<ul><li><b>Five statues:</b> cube one of each to open the Colossal Summit.</li><li><b>Where they come from:</b> the act bosses in Hell. ${D2.notes.statues} How often is under <a href="#statues">Ancient statues</a>.</li></ul>`)}
    <h2>Steps, in order</h2><ol><li>Collect the five statues.</li><li>Decide which jewel you want. The last Ancient you kill decides it.</li><li>Cube the statues and enter the Colossal Summit.</li><li>Kill the other two first, then the one with your jewel.</li></ol>
    <h2>Who drops what</h2><div class="cols two"><section><h3>Statues</h3>${itemTable(statues, ['Boss', 'Statue'])}</section><section><h3>Jewels</h3>${jewelTable(colossalJewels)}</section></div>
    <h2>Reward</h2><p>You can wear only one of these jewels at a time.</p>${uniqueCards((u) => u.code === 'cjw')}`;
}
