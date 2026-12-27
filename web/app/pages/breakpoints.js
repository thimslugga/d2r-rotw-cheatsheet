// Cast, hit recovery and block breakpoints.

import { $, $$, esc, main } from '../dom.js';
import { options } from '../html.js';
import { save, state } from '../state.js';

const reached = (points, value) => points.filter(([v]) => v <= value).length - 1;
function breakpointTable(kind, value, only) {
  const t = D2.breakpoints[kind];
  const rows = t.rows.filter((r) => !only || r.cls === only || r.cls === 'merc');
  const width = Math.max(...rows.map((r) => r.points.length));
  return `<div class="scroll"><table><thead><tr><th>Class</th><th class="n" colspan="${width}" style="text-align:left">% needed, with frames below</th></tr></thead><tbody>${rows
    .map((r) => {
      const at = value === '' ? -1 : reached(r.points, Number(value));
      return `<tr><td class="nw">${esc(r.label)}</td>${r.points.map(([v, f], i) => `<td class="n${i === at ? ' hit' : ''}">${v}<br><span class="dim">${f}f</span></td>`).join('')}${'<td></td>'.repeat(width - r.points.length)}</tr>`;
    })
    .join('')}</tbody></table></div>${t.note ? `<p class="dim">${t.note}</p>` : ''}`;
}

export function breakpointsPage() {
  const s = (state.inputs.bp ||= { cls: '', fcr: '', fhr: '', fbr: '' });
  main.innerHTML = `<h1>Breakpoints</h1><p>25 frames are one second. Only the listed values make you faster. Enter your own to mark where you stand.</p>
    <div class="bar"><label>Class <select name="cls"><option value="">All</option>${options(Object.entries(D2.classNames), s.cls)}</select></label>${['fcr', 'fhr', 'fbr'].map((k) => `<label>Your ${k.toUpperCase()} <input name="${k}" type="number" min="0" max="1000" value="${esc(s[k])}"></label>`).join('')}</div><div id="list"></div>`;
  const draw = () => {
    $$('.bar [name]').forEach((e) => (s[e.name] = e.value));
    save();
    $('#list').innerHTML = ['fcr', 'cast', 'fhr', 'fbr']
      .map(
        (k) =>
          `<h2>${D2.breakpoints[k].title}</h2>${breakpointTable(k, s[k === 'cast' ? 'fcr' : k], s.cls)}`,
      )
      .join('');
  };
  $('.bar').addEventListener('input', draw);
  draw();
}
