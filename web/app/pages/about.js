// Glossary, changelog, tools and credits.

import { $, esc, main } from '../dom.js';
import { bullets, link, row, section, table, textTable } from '../html.js';
import { forgetEverything } from '../state.js';

export function glossaryPage() {
  main.innerHTML = `<h1>Glossary</h1>${textTable(D2.glossary, ['Term', 'Meaning'])}`;
}

export function changelogPage() {
  main.innerHTML = `<h1>Changelog</h1><p>The changes in each Diablo II: Resurrected patch.</p>${D2.whatsNew.map((n) => `<h2>${esc(n.title)}</h2>${bullets(n.points)}<p>${link(n.url, "Blizzard's notes")}</p>`).join('')}`;
}

export function toolsPage() {
  main.innerHTML = `<h1>Third-party tools and services</h1><div class="cols">${D2.links.map(([t, l]) => section(t, `<ul>${l.map(([n, u]) => `<li>${link(u, n)}</li>`).join('')}</ul>`)).join('')}</div>
    <h2>Credits</h2><p>This page is built with the work of others.</p>${table(
      ['Used for', 'Source'],
      D2.credits.map(([w, n, u]) => row([esc(w), link(u, n)])),
    )}<p class="dim">Game data from ${D2.season.dataDate}. Diablo and its artwork belong to Blizzard Entertainment. This is a fan page.</p>
    <h2>Saved data</h2><p>Your owned runes, starred runewords and calculator inputs are stored in this browser only.</p><button id="reset">Delete saved data</button>`;
  $('#reset').addEventListener('click', () => {
    if (confirm('Delete your owned runes, starred runewords and calculator inputs?')) {
      forgetEverything();
      location.reload();
    }
  });
}
