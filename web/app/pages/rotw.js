// What the Reign of the Warlock expansion added.

import { esc, main } from '../dom.js';
import { bullets, link, section } from '../html.js';

const NOTES = D2.whatsNew.find((n) => n.title.startsWith('Reign of the Warlock'));

export function rotwPage() {
  main.innerHTML = `<h1>Reign of the Warlock</h1><p>The expansion of February 2026. It added the <a href="#classes">Warlock</a> with <a href="#skills/Warlock">30 skills</a>, new <a href="#uniques">unique items</a>, <a href="#sets">sets</a> and <a href="#runewords">runewords</a>, and the features below. Later patches are in the <a href="#changelog">Changelog</a>.</p>
    <div class="cols two">${D2.rotw.map(([title, points]) => section(esc(title), bullets(points))).join('')}</div>
    <p>More on <a href="#terror">Terror zones</a>, <a href="#shards">Worldstone Shards</a> and the <a href="#ancients">Colossal Ancients</a>. Source: ${link(NOTES.url, "Blizzard's announcement")}.</p>`;
}
