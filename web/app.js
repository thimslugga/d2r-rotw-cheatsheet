(function () {
  'use strict';
  const $ = (s, root = document) => root.querySelector(s);
  const $$ = (s, root = document) => [...root.querySelectorAll(s)];
  const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
  const num = (n) => n.toLocaleString('en-US');
  const TIER = ['Normal', 'Exceptional', 'Elite'];
  const cls = (c) => D2.classNames[c] || 'Mercenary';
  const main = $('#main');

  // ---- saved state ---------------------------------------------------------
  const KEY = 'd2r-rotw-cheatsheet';
  const state = { runes: {}, favorites: [], inputs: {} };
  try {
    Object.assign(state, JSON.parse(localStorage.getItem(KEY)) || {});
  } catch {
    /* storage blocked or damaged: start empty */
  }
  const save = () => {
    try {
      localStorage.setItem(KEY, JSON.stringify(state));
    } catch {
      /* the page still works without storage */
    }
  };
  const toggle = (list, value) => {
    const i = list.indexOf(value);
    if (i < 0) list.push(value);
    else list.splice(i, 1);
    save();
  };

  // ---- html helpers ----------------------------------------------------------
  const icon = (key, alt = '') =>
    D2.icons[key] ? `<img class="icon" src="${D2.icons[key]}" alt="${esc(alt)}">` : '';
  const rune = (name, dimmed, plain) =>
    `<span class="r rune${dimmed ? ' no' : ''}"${plain ? '' : ` data-tip="r:${name}"`}>${icon('rune-' + name.toLowerCase())} ${name}</span>`;
  const stats = (lines) =>
    `<ul class="stats">${lines.map((l) => `<li>${esc(l)}</li>`).join('')}</ul>`;
  const tag = (t) =>
    t
      ? ` <span class="tag now" title="Changed in patch 3.4. Online non-ladder and LoD have the older version.">3.4 ladder/offline</span>`
      : '';
  const colorDamage = (text) =>
    esc(text).replace(
      /\b(Fire|Cold|Lightning|Poison|Magic|Physical)\b(?! Items)/g,
      '<span class="$1">$1</span>',
    );
  const table = (head, rows, wide) =>
    `<div class="scroll${wide ? ' wide-wrap' : ''}"><table${wide ? ' class="wide"' : ''}><thead><tr>${head.map((h) => (h.startsWith('<th') ? h : `<th>${h}</th>`)).join('')}</tr></thead><tbody>${rows.join('')}</tbody></table></div>`;
  const row = (cells) =>
    `<tr>${cells.map((c) => (typeof c === 'string' && c.startsWith('<td') ? c : `<td>${c ?? ''}</td>`)).join('')}</tr>`;
  const N = (v) => `<td class="n">${v || v === 0 ? v : '-'}</td>`;
  const options = (list, chosen) =>
    list
      .map(
        ([v, l]) =>
          `<option value="${esc(v)}"${String(v) === String(chosen) ? ' selected' : ''}>${esc(l)}</option>`,
      )
      .join('');
  const plain = (rows, head) =>
    table(
      head,
      rows.map((r) => row(r.map(esc))),
    );
  const link = (url, label) =>
    `<a href="${esc(url)}" target="_blank" rel="noopener">${esc(label)}</a>`;
  const bullets = (items) => `<ul>${items.map((i) => `<li>${esc(i)}</li>`).join('')}</ul>`;
  const section = (title, body) => `<section><h2>${title}</h2>${body}</section>`;

  /** Copy each column heading into its cells; narrow screens stack the cells and show it there. */
  const labelCells = () =>
    $$('.wide-wrap table', main).forEach((t) => {
      const heads = $$('thead th', t).map((h) => h.textContent);
      $$('tbody tr', t).forEach((tr) =>
        [...tr.cells].forEach((c, i) => (c.dataset.h = heads[i] || '')),
      );
    });

  const GEM = {
    Fire: 'ruby',
    Cold: 'sapphire',
    Lightning: 'topaz',
    Poison: 'emerald',
    Magic: 'amethyst',
    Physical: 'skull',
  };
  const immune = (types) =>
    types
      .map((t) => `<span class="imm ${t}">${icon(`gem-${GEM[t]}_perfect`)} ${t}</span>`)
      .join(' ');

  // ---- item tooltips ---------------------------------------------------------
  const setBonus = (b) =>
    b
      .map(
        ([when, lines]) =>
          `<div><span class="dim">${esc(when)}:</span> <span class="set">${esc(lines.join(', '))}</span></div>`,
      )
      .join('');
  const itemTip = (i, color) =>
    `<h3 class="${color}">${esc(i.name)}</h3><div class="base ${color}">${esc(i.base)}</div><div class="req">Required Level: ${i.level}</div>${stats(i.stats)}${i.partial?.length ? `<div class="bonus">${setBonus(i.partial)}</div>` : ''}${i.source ? `<div class="bonus dim">From: ${esc(i.source)}</div>` : ''}<footer><span>qlvl ${i.qlvl}</span>${i.tc ? `<span>TC ${i.tc}</span>` : ''}${tag(i.tag)}</footer>`;
  const wordTip = (r, lack = [], foot = '') =>
    `<h3 class="name runeword">${esc(r.name)}</h3><div class="base dim bases">${r.runes.length} sockets: <a href="#items/${r.types.join('+')}:${r.runes.length}">${esc(r.on.join(', '))}</a></div><div class="stones">${r.runes.map((x) => rune(x, lack.includes(x), true)).join('')}</div><div class="req">Required Level: ${r.level}</div>${r.variants.map((v) => (r.variants.length > 1 ? `<div class="on">${esc(v.on)}</div>` : '') + stats(v.stats)).join('')}<footer>${foot}${r.rotw ? '<span class="tag">New in RotW</span>' : ''}${tag(r.tag)}</footer>`;
  const runeTip = (r) =>
    `<h3 class="rune">${r.name} Rune</h3><div class="req">Required Level: ${r.level}</div>${[
      ['Weapon', r.weapon],
      ['Armor and helm', r.helm],
      ['Shield', r.shield],
    ]
      .map(([l, t]) => `<div class="on">${l}</div>${stats(t)}`)
      .join('')}`;
  const TIPS = new Map([
    ...D2.uniques.map((u) => ['u:' + u.name, () => itemTip(u, 'unique')]),
    ...D2.sets.flatMap((s) => s.items.map((i) => ['s:' + i.name, () => itemTip(i, 'set')])),
    ...D2.runewords.map((r) => ['w:' + r.name, () => wordTip(r)]),
    ...D2.runes.map((r) => ['r:' + r.name, () => runeTip(r)]),
  ]);
  const hint = (id, color, label) =>
    `<span class="${color}" data-tip="${esc(id)}" tabindex="0">${esc(label)}</span>`;
  const tipBox = $('#tip');
  const showTip = (el) => {
    const make = TIPS.get(el.dataset.tip);
    if (!make) return;
    tipBox.innerHTML = make();
    tipBox.hidden = false;
    const at = el.getBoundingClientRect(),
      box = tipBox.getBoundingClientRect(),
      gap = 10;
    const right = at.right + gap + box.width < innerWidth;
    const left = right ? at.right + gap : at.left - gap - box.width;
    tipBox.style.left =
      Math.max(8, Math.min(left < 8 ? at.left : left, innerWidth - box.width - 8)) + 'px';
    const below = !right && left < 8 ? at.bottom + gap : at.top - 20;
    tipBox.style.top = Math.max(8, Math.min(below, innerHeight - box.height - 8)) + 'px';
  };
  const hideTip = () => {
    tipBox.hidden = true;
  };
  for (const [on, off] of [
    ['mouseover', 'mouseout'],
    ['focusin', 'focusout'],
  ]) {
    document.addEventListener(on, (e) => {
      const el = e.target.closest?.('[data-tip]');
      if (el) showTip(el);
    });
    document.addEventListener(off, (e) => {
      if (e.target.closest?.('[data-tip]')) hideTip();
    });
  }
  addEventListener('scroll', hideTip, { passive: true });

  /** Cards or table, remembered for all item lists. */
  const viewSwitch = () =>
    `<span class="seg" role="group" aria-label="View">${[
      ['cards', 'Cards'],
      ['table', 'Table'],
    ]
      .map(
        ([v, l]) =>
          `<button type="button" data-view="${v}" aria-pressed="${(state.view || 'cards') === v}">${l}</button>`,
      )
      .join('')}</span>`;
  const cards = () => state.view !== 'table';
  const onView = (update) =>
    $('.seg', main).addEventListener('click', (e) => {
      const v = e.target.dataset.view;
      if (!v) return;
      state.view = v;
      save();
      $$('.seg button', main).forEach((b) => b.setAttribute('aria-pressed', b.dataset.view === v));
      update();
    });

  /** A filtered list page. draw() returns [html, count]; the filters keep focus because only the list is redrawn. */
  function filtered(filters, draw, query) {
    $('.bar', main).insertAdjacentHTML('afterbegin', filters);
    const text = $('[name=q]', main);
    if (text && query) text.value = query;
    const update = () => {
      const f = Object.fromEntries(
        $$('.bar [name]', main).map((e) => [e.name, e.type === 'checkbox' ? e.checked : e.value]),
      );
      f.q = (f.q || '').trim().toLowerCase();
      const [html, count] = draw(f);
      $('#list').innerHTML =
        count === 0 ? '<p>Nothing matches these filters. Clear the text or pick "All".</p>' : html;
      labelCells();
      $('.bar output', main).textContent = `${count} shown`;
    };
    $('.bar', main).addEventListener('input', update);
    update();
    return update;
  }
  const shell = (title, intro = '') => {
    main.innerHTML = `<h1>${title}</h1>${intro}<div class="bar"><output></output></div><div id="list"></div>`;
  };
  const Q =
    '<input name="q" type="search" placeholder="Filter by name or stat" aria-label="Filter">';
  const has = (q, ...texts) => !q || texts.join(' ').toLowerCase().includes(q);

  /** Filters also match stats, so put items whose own name matches ahead of the rest. */
  const nameFirst = (rows, q) => {
    if (!q) return rows;
    const rank = (r) => {
      const n = r.name.toLowerCase();
      return n === q ? 0 : n.includes(q) ? 1 : 2;
    };
    return rows
      .map((r, i) => [rank(r), i, r])
      .toSorted((a, b) => a[0] - b[0] || a[1] - b[1])
      .map((x) => x[2]);
  };

  // ---- breakpoints --------------------------------------------------------------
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

  // ---- pages -------------------------------------------------------------------
  const pages = {};

  pages.quick = () => {
    const f = D2.farming;
    const pick = () => {
      const c = (state.inputs.cls ||= 'ama');
      $$('.classes button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.cls === c));
      $('#rails').innerHTML = ['fcr', 'fhr', 'fbr']
        .map(
          (k) =>
            `<div><h3>${D2.breakpoints[k].title}</h3>${D2.breakpoints[k].rows
              .filter((r) => r.cls === c)
              .map(
                (r) =>
                  `<div class="rail"><div>${esc(r.label)}</div><div class="steps">${r.points.map(([v, frames], i, all) => `<span style="--heat:${Math.round((100 * i) / Math.max(1, all.length - 1))}%">${v}<small>${frames} fr</small></span>`).join('')}</div></div>`,
              )
              .join('')}</div>`,
        )
        .join('');
    };
    main.innerHTML = `<h1>Quick reference</h1>
      <p>Reign of the Warlock, patch ${D2.season.patch}, Ladder Season ${D2.season.ladder}. <a href="#changelog">What changed</a></p>${D2.events
        .filter((e) => Date.now() >= Date.parse(e.start) && Date.now() < Date.parse(e.end))
        .map(
          (e) =>
            `<p id="event"><b>${esc(e.name)}.</b> ${esc(e.text)} ${link(e.url, 'Blizzard')}</p>`,
        )
        .join('')}
      <h2>Your breakpoints</h2><div class="classes" role="group" aria-label="Class">${Object.entries(
        D2.classNames,
      )
        .map(([c, n]) => `<button data-cls="${c}">${n}</button>`)
        .join('')}</div>
      <div class="rails" id="rails"></div><p class="dim">Percent needed, with frames (fr) below. 25 frames are one second. <a href="#breakpoints">Mercenaries and your own values</a></p>
      <h2>Runes</h2><div class="ribbon">${D2.runes.map((r) => `<span data-tip="r:${r.name}" tabindex="0">${icon('rune-' + r.name.toLowerCase())}${r.name}</span>`).join('')}</div>
      <div class="cols">
      ${section(
        'Rune upgrades',
        table(
          ['Combine', 'Get'],
          D2.runes
            .filter((r) => r.up)
            .map((r) =>
              row([
                `${r.up.count} ${rune(r.name)}${r.up.gem ? ' + ' + esc(r.up.gem) : ''}`,
                rune(r.up.to),
              ]),
            ),
        ),
      )}
      ${section('Keys and organs', plain(f.pandemonium.keys, ['Kill', 'In', 'Get']) + plain(f.pandemonium.organs, ['Portal', 'Boss', 'Get']))}
      ${section('Hellforge runes', plain(f.hellforge, ['Difficulty', 'Range']))}
      ${section(
        'Countess, best rune',
        plain(
          [
            ['Normal', 'Ral'],
            ['Nightmare', 'Io'],
            ['Hell', 'Ist'],
          ],
          ['Difficulty', 'Rune'],
        ),
      )}
      ${section('Tal Rasha tomb symbols', '<p>Left to right: circle, crescent, square, star, chevrons, triangle, two circles. The quest log shows yours.</p>')}
      ${section('Offline /players', '<p>1 for quests and the Countess, 3 for Magic Find, 8 for experience.</p>')}
      ${section('Best places to level', plain(D2.leveling.power, ['Level', 'Where']))}
      </div>`;
    $('.classes').addEventListener('click', (e) => {
      const c = e.target.dataset.cls;
      if (c) {
        state.inputs.cls = c;
        save();
        pick();
      }
    });
    pick();
  };

  // -- runes and runewords
  const owned = (name) => state.runes[name] || 0;
  const needs = (rw) => rw.runes.reduce((m, r) => ((m[r] = (m[r] || 0) + 1), m), {});
  const missing = (rw) =>
    Object.entries(needs(rw))
      .filter(([r, n]) => owned(r) < n)
      .map(([r, n]) => [r, n - owned(r)]);

  pages.runes = () => {
    main.innerHTML = `<h1>Runes</h1><p>Click a rune to add one you own. <a href="#runewords">Runewords</a> then shows what you can make. Counts stay in this browser.</p>
      <div class="bar"><button id="none">Clear all</button><button id="all">Own every rune</button></div><div class="runes"></div>
      <h2>Runes in sockets</h2><div id="list"></div>`;
    const grid = $('.runes');
    const draw = () => {
      grid.innerHTML = D2.runes
        .map(
          (r) =>
            `<div class="${owned(r.name) ? 'have' : ''}"><button class="add" data-tip="r:${r.name}" data-rune="${r.name}" data-by="1" aria-label="Add ${r.name}, ${owned(r.name)} owned">${icon('rune-' + r.name.toLowerCase())}${r.name}</button><button data-rune="${r.name}" data-by="-1" class="less" aria-label="Remove ${r.name}"${owned(r.name) ? '' : ' disabled'}>-</button><span class="count">${owned(r.name)}</span></div>`,
        )
        .join('');
    };
    grid.addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      state.runes[b.dataset.rune] = Math.max(0, owned(b.dataset.rune) + Number(b.dataset.by));
      save();
      draw();
      $(
        `button[data-rune="${b.dataset.rune}"][data-by="${b.dataset.by}"]:not(:disabled)`,
        grid,
      )?.focus();
    });
    $('#none').addEventListener('click', () => {
      state.runes = {};
      save();
      draw();
    });
    $('#all').addEventListener('click', () => {
      D2.runes.forEach((r) => (state.runes[r.name] = Math.max(6, owned(r.name))));
      save();
      draw();
    });
    draw();
    $('#list').innerHTML = table(
      ['Rune', 'Level', 'Weapon', 'Armor and helm', 'Shield', 'Countess', 'Chests from', 'Upgrade'],
      D2.runes.map((r, i) =>
        row([
          `<td class="nw">${rune(r.name)} <span class="dim">${i + 1}</span></td>`,
          N(r.level),
          ...['weapon', 'helm', 'shield'].map((s) => r[s].map(colorDamage).join('<br>')),
          r.countess || '-',
          `<td class="nw">${r.chest || '-'}</td>`,
          r.up
            ? `<td class="nw">${r.up.count}x${r.up.gem ? ' + ' + esc(r.up.gem) : ''} = ${r.up.to}</td>`
            : '-',
        ]),
      ),
      true,
    );
  };

  pages.runewords = (query) => {
    shell(
      'Runewords',
      '<p>Runes go in this exact order, into a normal or superior base with exactly that many sockets. Values include the runes. The star adds a runeword to your shopping list.</p><div id="manifest"></div>',
    );
    const types = [...new Set(D2.runewords.flatMap((r) => r.on))].toSorted();
    let sort = 'name';
    const by = {
      name: (a, b) => a.name.localeCompare(b.name),
      level: (a, b) => a.level - b.level,
      sockets: (a, b) => a.runes.length - b.runes.length || a.level - b.level,
    };
    const manifest = () => {
      const want = {};
      D2.runewords
        .filter((r) => state.favorites.includes(r.name))
        .forEach((r) =>
          Object.entries(needs(r)).forEach(([k, n]) => (want[k] = (want[k] || 0) + n)),
        );
      const left = D2.runes.filter((r) => want[r.name] > owned(r.name));
      $('#manifest').innerHTML = Object.keys(want).length
        ? `<p><b>Still needed for starred runewords:</b> ${left.length ? left.map((r) => `${want[r.name] - owned(r.name)}x ${rune(r.name)}`).join(' ') : 'nothing, you own every rune.'}</p>`
        : '';
    };
    const update = filtered(
      `${Q}<label>Base <select name="on"><option value="">All</option>${options(types.map((t) => [t, t]))}</select></label><label>Sockets <select name="n"><option value="">All</option>${options([2, 3, 4, 5, 6].map((n) => [n, n]))}</select></label><label>Max level <input name="max" type="number" min="1" max="99"></label><label><input name="can" type="checkbox"> Can make</label><label><input name="fav" type="checkbox"> Starred</label><label><input name="top" type="checkbox"> Popular</label><label><input name="rotw" type="checkbox"> New in RotW</label><label>Sort <select name="sort">${options(
        [
          ['name', 'Name'],
          ['level', 'Level'],
          ['sockets', 'Sockets'],
        ],
      )}</select></label>${viewSwitch()}`,
      (f) => {
        sort = f.sort;
        const rows = nameFirst(
          D2.runewords
            .filter(
              (r) =>
                has(
                  f.q,
                  r.name,
                  r.runes.join(' '),
                  r.runes.join(''),
                  ...r.variants.flatMap((v) => v.stats),
                ) &&
                (!f.on || r.on.includes(f.on)) &&
                (!f.n || r.runes.length === Number(f.n)) &&
                (!f.max || r.level <= Number(f.max)) &&
                (!f.can || !missing(r).length) &&
                (!f.fav || state.favorites.includes(r.name)) &&
                (!f.top || r.top) &&
                (!f.rotw || r.rotw),
            )
            .toSorted(by[sort]),
          f.q,
        );
        const th = (k, label) =>
          `<th${sort === k ? ' aria-sort="ascending"' : ''}><button data-sort="${k}">${label}</button></th>`;
        const star = (r) => {
          const on = state.favorites.includes(r.name);
          return `<button data-fav="${esc(r.name)}" aria-pressed="${on}" aria-label="Star ${esc(r.name)}">${on ? 'Starred' : 'Star'}</button>`;
        };
        const lacks = (r) =>
          Object.values(state.runes).some(Boolean) ? missing(r).map((m) => m[0]) : [];
        if (cards())
          return [
            `<div class="tips">${rows.map((r) => `<article class="tip">${wordTip(r, lacks(r), star(r))}</article>`).join('')}</div>`,
            rows.length,
          ];
        return [
          table(
            [
              '<th></th>',
              th('name', 'Runeword'),
              th('sockets', 'Runes'),
              th('level', 'Level'),
              'Stats',
            ],
            rows.map((r) => {
              const lack = lacks(r);
              return row([
                star(r),
                `<span class="name runeword">${esc(r.name)}</span>${tag(r.tag)}${r.rotw ? ' <span class="tag">RotW</span>' : ''}<br><span class="dim">${r.runes.length} sockets: <a href="#items/${r.types.join('+')}:${r.runes.length}">${esc(r.on.join(', '))}</a></span>`,
                r.runes.map((x) => rune(x, lack.includes(x))).join(' '),
                N(r.level),
                r.variants
                  .map((v) => (r.variants.length > 1 ? `<b>${esc(v.on)}</b>` : '') + stats(v.stats))
                  .join(''),
              ]);
            }),
            true,
          ),
          rows.length,
        ];
      },
      query,
    );
    manifest();
    onView(update);
    $('#list').addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      if (b.dataset.sort) $('[name=sort]').value = b.dataset.sort;
      else toggle(state.favorites, b.dataset.fav);
      update();
      manifest();
    });
  };

  // -- items
  const itemRow = (i, color, extra = '') =>
    row([
      `<span class="name ${color}">${esc(i.name)}</span>${tag(i.tag)}<br><span class="dim">${esc(i.base)}</span>${i.source ? `<br><span class="dim">From: ${esc(i.source)}</span>` : ''}`,
      N(i.level),
      N(i.qlvl),
      N(i.tc),
      stats(i.stats) + extra,
    ]);
  const itemCard = (i, color) => `<article class="tip">${itemTip(i, color)}</article>`;
  const ITEM_HEAD = ['Item', 'Level', 'qlvl', 'TC', 'Stats'];

  pages.uniques = (query) => {
    shell(
      'Unique items',
      '<p>An item drops only from monsters whose level is at least its qlvl. <b>3.4 ladder/offline</b> marks stats that online non-ladder does not have yet.</p>',
    );
    const kinds = [...new Set(D2.uniques.map((u) => u.kind))].toSorted();
    const update = filtered(
      `${Q}<label>Type <select name="kind"><option value="">All</option>${options(kinds.map((k) => [k, k]))}</select></label><label>Base <select name="tier"><option value="">All</option>${options(TIER.map((t, i) => [i, t]))}</select></label><label>Max level <input name="max" type="number" min="1" max="99"></label><label><input name="now" type="checkbox"> Changed in 3.4</label>${viewSwitch()}`,
      (f) => {
        const rows = nameFirst(
          D2.uniques.filter(
            (u) =>
              has(f.q, u.name, u.base, ...u.stats) &&
              (!f.kind || u.kind === f.kind) &&
              (f.tier === '' || u.tier === Number(f.tier)) &&
              (!f.max || u.level <= Number(f.max)) &&
              (!f.now || u.tag),
          ),
          f.q,
        );
        return [
          cards()
            ? `<div class="tips">${rows.map((u) => itemCard(u, 'unique')).join('')}</div>`
            : table(
                ITEM_HEAD,
                rows.map((u) => itemRow(u, 'unique')),
                true,
              ),
          rows.length,
        ];
      },
      query,
    );
    onView(update);
  };

  pages.sets = (query) => {
    shell('Set items');
    const update = filtered(
      `${Q}${viewSwitch()}`,
      (f) => {
        const sets = nameFirst(
          D2.sets.filter((s) =>
            has(f.q, s.name, ...s.full, ...s.items.flatMap((i) => [i.name, i.base, ...i.stats])),
          ),
          f.q,
        );
        return [
          sets
            .map(
              (s) =>
                `<h2 class="set">${esc(s.name)}${s.cls ? ` <span class="tag">${cls(s.cls)}</span>` : ''}</h2><div class="setplate">${setBonus([...s.partial, ['Full set', s.full]])}</div>${
                  cards()
                    ? `<div class="tips">${s.items.map((i) => itemCard(i, 'set')).join('')}</div>`
                    : table(
                        ITEM_HEAD,
                        s.items.map((i) => itemRow(i, 'set', setBonus(i.partial))),
                        true,
                      )
                }`,
            )
            .join(''),
          sets.length,
        ];
      },
      query,
    );
    onView(update);
  };

  pages.items = (query) => {
    shell(
      'Base items',
      '<p>Every weapon and armor base: its sockets, and the set and unique items it can become. An unidentified gold Shako can only be Harlequin Crest, so check here before you trade for an unidentified item.</p><p class="dim">Larzuk gives a white base its maximum sockets for its item level; the cube rolls 1 to 6, capped at that maximum. Speed is WSM, where lower is faster. Armor weight slows running and stamina.</p>',
    );
    const [wanted, sockets] = (query || '').includes(':') ? query.split(':') : ['', ''];
    let active = wanted ? wanted.split('+') : null;
    if (active)
      $('.bar').insertAdjacentHTML(
        'beforebegin',
        `<p id="only">Showing bases for one runeword. <button>Show all items</button></p>`,
      );
    const kinds = [...new Set(D2.bases.map((b) => b.kind))].toSorted();
    const special = {};
    const add = (code, id, color, name) => (special[code] ||= []).push({ id, color, name });
    D2.sets.forEach((set) => set.items.forEach((i) => add(i.code, 's:' + i.name, 'set', i.name)));
    D2.uniques.forEach((u) => add(u.code, 'u:' + u.name, 'unique', u.name));
    // Keep the normal, exceptional and elite version of a base together.
    const order = [...new Set(D2.bases.map((b) => b.family))];
    const bases = D2.bases.toSorted(
      (a, b) =>
        a.kind.localeCompare(b.kind) ||
        order.indexOf(a.family) - order.indexOf(b.family) ||
        a.tier - b.tier,
    );
    const damage = (b) =>
      b.def
        ? `${b.def.join('-')} defense${b.block ? `<br>${b.block}% block` : ''}`
        : [
            ['', b.one],
            ['2H ', b.two],
            ['throw ', b.throw],
          ]
            .filter((d) => d[1])
            .map(([l, d]) => l + d.join('-'))
            .join('<br>');
    const speed = (b) =>
      b.slot === 'weapons' ? b.wsm : { 0: 'light', 5: 'medium', 10: 'heavy' }[b.weight] || '-';
    const update = filtered(
      `${Q}<label>Type <select name="kind"><option value="">All</option>${options(kinds.map((k) => [k, k]))}</select></label><label>Tier <select name="tier"><option value="">All</option>${options(TIER.map((t, i) => [i, t]))}</select></label><label>Can have sockets <select name="n"><option value="">Any</option>${options(
        [1, 2, 3, 4, 5, 6].map((n) => [n, n]),
        sockets,
      )}</select></label><label><input name="special" type="checkbox"> Has a set or unique</label>`,
      (f) => {
        const rows = nameFirst(
          bases.filter(
            (b) =>
              has(f.q, b.name, b.kind, ...(special[b.code] || []).map((x) => x.name)) &&
              (!f.kind || b.kind === f.kind) &&
              (f.tier === '' || b.tier === Number(f.tier)) &&
              (!f.n || b.sockets[2] >= Number(f.n)) &&
              (!f.special || special[b.code]) &&
              (!active || active.some((c) => b.is.includes(c))),
          ),
          f.q,
        );
        return [
          table(
            [
              'Item',
              'Type',
              'Set and unique items',
              'Damage or defense',
              'Speed or weight',
              'Sockets by ilvl 1-25 / 26-40 / 41+',
              'Level',
              'Str / Dex',
              'qlvl / TC',
            ],
            rows.map((b) =>
              row([
                `<span class="name">${esc(b.name)}</span><br><span class="dim">${TIER[b.tier]}</span>`,
                esc(b.kind) + (b.cls ? `<br><span class="tag">${cls(b.cls)}</span>` : ''),
                (special[b.code] || []).map((x) => hint(x.id, x.color, x.name)).join('<br>'),
                `<td class="nw">${damage(b)}</td>`,
                N(speed(b)),
                N(b.sockets.join(' / ')),
                N(b.level),
                N(`${b.str} / ${b.dex}`),
                N(`${b.qlvl} / ${b.tc}`),
              ]),
            ),
            true,
          ),
          rows.length,
        ];
      },
      active ? '' : query,
    );
    $('#only button')?.addEventListener('click', () => {
      active = null;
      $('[name=n]').value = '';
      $('#only').remove();
      update();
    });
  };

  pages.charms = () => {
    const recipes = D2.cube.filter((c) => c.group === 'Sunder charms');
    main.innerHTML = `<h1>Charms</h1>
      <h2>Unique charms</h2>${uniqueCards((u) => ['Annihilus', 'Hellfire Torch', "Gheed's Fortune"].includes(u.name))}
      <h2>Skill grand charms</h2><p>Each adds +1 to one skill tree. All need item level 50 and character level 42. Reroll one with 3 perfect gems. The tier is the original author's opinion and predates the Warlock.</p>${table(
        ['Prefix', 'Skill tree', 'Class', 'Tier'],
        D2.skillers.map((k) =>
          row([
            `<span class="magic">${esc(k.prefix)}</span>`,
            esc(k.tab),
            cls(k.cls),
            k.tier || '-',
          ]),
        ),
      )}
      <h2>Latent sunder charms</h2><p>They break one kind of monster immunity and lower your own resistance to it. <a href="#mechanics">What counts against immune monsters</a>. They drop in Hell, from Heralds of Terror or from any monster that drops item level 75 or higher.</p>${uniqueCards((u) => u.name.startsWith('Latent '))}
      <h2>Renewed sunder charms</h2><p>Cube a latent charm to fix its penalty at the lowest value and add random bonuses.</p>${table(
        ['Put in', 'Get'],
        recipes.map((c) => row([esc(c.in), hint('u:' + c.out, 'unique', c.out)])),
      )}<br>${uniqueCards((u) => u.name.startsWith('Renewed '))}`;
  };

  pages.tokens = () => {
    const f = D2.farming;
    main.innerHTML = `<h1>Tokens, keys and shards</h1><p>Event materials: where each one drops and what it makes.</p><div class="cols">
      ${section('Token of Absolution', '<p>Resets your skill and stat points. Cube all four essences to make one. Essences drop in Hell.</p>' + plain(f.essences, ['Boss', 'Essence']))}
      ${section('Keys', '<p>Three different keys open a portal of the <a href="#pandemonium">Pandemonium event</a>.</p>' + plain(f.pandemonium.keys, ['Kill', 'In', 'Get']))}
      ${section('Organs', '<p>Three different organs open Uber Tristram.</p>' + plain(f.pandemonium.organs, ['Portal', 'Boss', 'Get']))}
      ${section('Statues', '<p>All five open the fight with the <a href="#ancients">Colossal Ancients</a>.</p>' + plain(f.statues, ['Boss', 'Statue']))}
      ${section('Worldstone Shards', `<p>${D2.notes.shards}</p>${plain(f.shards, ['Shard', 'Terrorizes'])}<p>See <a href="#terror">Terror zones</a> and <a href="#charms">Charms</a>.</p>`)}</div>`;
  };

  pages.belts = () => {
    main.innerHTML = `<h1>Belts and potion slots</h1><p>Without a belt you have 4 slots. Every exceptional and elite belt has all 16.</p>${table(
      ['Potion slots', 'Belts'],
      [...new Set(D2.belts.map((b) => b[1]))].map((n) =>
        row([
          N(n),
          D2.belts
            .filter((b) => b[1] === n)
            .map((b) => esc(b[0]))
            .join(', '),
        ]),
      ),
    )}`;
  };

  pages.farming = () => {
    const best = Object.entries(
      Object.groupBy(
        D2.runes.filter((x) => x.countess),
        (x) => x.countess,
      ),
    );
    main.innerHTML = `<h1>Item farming</h1><div class="cols">
      ${section('Hellforge drops', '<p>One reward per character and difficulty. Every rune in the range is equally likely.</p>' + plain(D2.farming.hellforge, ['Difficulty', 'Random rune']))}
      ${section(
        'Countess runes',
        `<p>The Countess, in Act 1 under the Forgotten Tower, rolls extra runes up to these. Offline, use /players 1. In Hell she also drops the Key of Terror.</p>${table(
          ['Difficulty', 'Adds these runes'],
          best.map(([d, list]) => row([d, list.map((x) => rune(x.name)).join(' ')])),
        )}`,
      )}
      ${section('Bases for Spirit', `<p>${esc(D2.leveling.swordBases)}</p>`)}</div>
      <h2>Level 85+ areas</h2><p>In Hell these can drop every item. Pick one whose immunities your build can handle, or <a href="#acts">filter all areas</a>.</p>${table(
        ['Act', 'Area', 'Immune monsters in Hell'],
        D2.areas
          .filter((a) => a.levels?.[2] >= 85)
          .map((a) => row([N(a.act), `<td class="nw name">${esc(a.name)}</td>`, immune(a.immune)])),
      )}`;
  };

  pages.vendors = () => {
    main.innerHTML = `<h1>Vendor shopping</h1><h2>Vendor item level</h2><p>The level of the items a vendor sells limits their affixes and sockets.</p>${plain(D2.vendorLevels, ['Vendor', 'Highest item level'])}<h2>Items worth shopping for</h2><p>Leave town and come back to refresh the stock.</p>${plain(
      D2.shopping.filter((x) => x[3] !== 'Gamble'),
      ['Item', 'Item level', 'Your level', 'Where'],
    )}`;
  };

  pages.gambling = () => {
    const g = D2.gamble,
      pct = (n) => `${(n / 1000).toFixed(2)}%`;
    main.innerHTML = `<h1>Gambling</h1><div class="cols">${section(
      'Gambling odds',
      '<p>The item level is your level, minus 5 to plus 4.</p>' +
        plain(
          [
            ['Unique', pct(g.unique)],
            ['Set', pct(g.set)],
            ['Rare', pct(g.rare)],
            ['Magic', pct(100000 - g.unique - g.set - g.rare)],
          ],
          ['Quality', 'Chance'],
        ),
    )}${section(
      'Worth gambling for',
      plain(
        D2.shopping
          .filter((x) => x[3] === 'Gamble')
          .map((x) => [x[0], x[1], x[2].replace(' (gamble)', '')]),
        ['Item', 'Item level', 'Your level'],
      ) + '<p>See the <a href="#affixes">affix calculator</a> for what a base can roll.</p>',
    )}</div>`;
  };

  pages.gems = () => {
    main.innerHTML = `<h1>Gems</h1>${D2.gems
      .map((g) =>
        section(
          g.name,
          table(
            ['Quality', 'Level', 'Weapon', 'Armor and helm', 'Shield'],
            g.tiers.map((t) =>
              row([
                `<td class="nw">${icon(`gem-${g.name.toLowerCase()}_${t.tier === 'Standard' ? 'normal' : t.tier.toLowerCase()}`)} ${t.tier}</td>`,
                N(t.level),
                ...['weapon', 'helm', 'shield'].map((s) => t[s].map(colorDamage).join('<br>')),
              ]),
            ),
            true,
          ),
        ),
      )
      .join('')}`;
  };

  pages.cube = (query) => {
    shell(
      'Cube recipes and crafting',
      '<p>Every recipe that is switched on in the current game data.</p>',
    );
    const groups = [...new Set(D2.cube.map((c) => c.group))].toSorted();
    filtered(
      `${Q}<label>Group <select name="g"><option value="">All</option>${options(groups.map((g) => [g, g]))}</select></label>`,
      (f) => {
        const rows = D2.cube.filter(
          (c) => has(f.q, c.in, c.out, c.group, ...c.mods) && (!f.g || c.group === f.g),
        );
        const by = groups.filter((g) => rows.some((r) => r.group === g));
        const note = (g) =>
          g.startsWith('Crafting')
            ? '<p class="dim">Works with the exceptional and elite versions of the base too. Crafted item level = half your level + half the item\'s level. Affixes at item level 1-30: 1 to 4; 31-50: 2 to 4; 51-70: 3 or 4; 71+: always 4.</p>'
            : '';
        return [
          by
            .map(
              (g) =>
                `<h2>${esc(g)}</h2>${note(g)}${table(
                  ['Put in', 'Get', 'Adds'],
                  rows
                    .filter((r) => r.group === g)
                    .map((r) =>
                      row([
                        esc(r.in),
                        `<b>${esc(r.out)}</b>${r.note ? ` <span class="tag">${r.note}</span>` : ''}`,
                        r.mods.map(esc).join('<br>'),
                      ]),
                    ),
                  true,
                )}`,
            )
            .join(''),
          rows.length,
        ];
      },
      query,
    );
  };

  // -- character
  pages.breakpoints = () => {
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
  };

  const WEAPONS = D2.bases
    .filter((b) => b.slot === 'weapons')
    .map((b) => ({
      name: b.name,
      wsm: b.wsm,
      wc: b.type === 'swor' && b.wc2 === '2hs' ? '2hs' : b.wc,
      type: b.is.includes('jave') ? 'jave' : b.is.includes('spea') ? 'spea' : b.type,
      kind: b.kind,
      cls: b.cls,
      thrown: Boolean(b.throw),
    }))
    .toSorted((a, b) => a.name.localeCompare(b.name));
  const MERCS = {
    a1: 'Act 1 Rogue',
    a2: 'Act 2 Guard',
    a5b: 'Act 5 Barbarian (Bash)',
    a5f: 'Act 5 Barbarian (Frenzy)',
  };
  pages.ias = () => {
    const s = (state.inputs.ias ||= {});
    const defaults = {
      cls: 'pal',
      form: 'human',
      skill: 'Zeal',
      weapon: 'Phase Blade',
      offhand: '',
      gearIAS: 0,
      weaponIAS: 0,
      offhandIAS: 0,
      vary: 'gearIAS',
    };
    for (const k in defaults) s[k] ??= defaults[k];
    const LEVELS = [
      ['fanaticism', 'Fanaticism'],
      ['burst', 'Burst of Speed'],
      ['werewolf', 'Werewolf'],
      ['maul', 'Maul'],
      ['frenzy', 'Frenzy'],
      ['purge', 'Hex: Purge'],
      ['cleave', 'Cleave'],
      ['mirrored', 'Mirrored Blades'],
      ['holyFreeze', 'Enemy Holy Freeze'],
    ];
    const FLAGS = [
      ['markOfBear', 'Mark of the Bear'],
      ['decrepify', 'Decrepify'],
      ['chilled', 'Chilled'],
      ['lethargy', 'Sigil: Lethargy (PvP)'],
      ['oneHanded', 'Two-handed sword in one hand'],
    ];
    main.innerHTML = `<h1>Attack speed calculator</h1><p>Pick a setup to see every breakpoint. The marked row is where you are now.</p><div class="form" id="ias"></div><div id="list"></div>
      <h2>How it works</h2><p>Item IAS has diminishing returns: EIAS = 120 x IAS / (120 + IAS). Skills and slows count in full, and WSM is subtracted. The sum is capped at +75, or +150 in wereform.</p>
      <p>Shared stats: Frenzy, Double Swing, Double Throw and Dragon Claw average the speed and IAS of both weapons. Whirlwind hits on frames 4 and 8, then at the speed shown.</p>
      <p class="dim">Tested against Warren1001's calculator (v1.2.6). A Warlock's one-handed use of a two-handed weapon has no separate published timing, so it uses the two-handed animation.</p>`;
    const form = $('#ias');
    const applies = (k) =>
      ({
        werewolf: s.form === 'wolf',
        maul: s.form === 'bear' && s.cls === 'dru',
        frenzy: ['bar', 'a5f'].includes(s.cls),
        purge: s.cls === 'war',
        cleave: s.skill === 'Cleave',
        mirrored: s.skill === 'Mirrored Blades',
        markOfBear: IAS.isPlayer(s.cls),
        oneHanded: s.cls === 'bar' && WEAPONS.find((w) => w.name === s.weapon)?.wc === '2hs',
      })[k] ?? true;
    const pick = (list, value) => (list.includes(value) ? value : list[0]);
    const byKind = (list, chosen) =>
      [...new Set(list.map((w) => w.kind))]
        .toSorted()
        .map(
          (k) =>
            `<optgroup label="${esc(k)}">${options(
              list.filter((w) => w.kind === k).map((w) => [w.name, `${w.name} [${w.wsm}]`]),
              chosen,
            )}</optgroup>`,
        )
        .join('');
    const draw = () => {
      s.form = pick(IAS.formsFor(s.cls), s.form);
      const skills = IAS.skillsFor(s.cls, s.form);
      s.skill = pick(skills, s.skill);
      const mains = WEAPONS.filter((w) => IAS.canUse(s.cls, s.skill, w));
      const bare = IAS.isPlayer(s.cls) && IAS.canUse(s.cls, s.skill, IAS.UNARMED);
      s.weapon = pick([...(bare ? ['Unarmed'] : []), ...mains.map((w) => w.name)], s.weapon);
      const weapon = WEAPONS.find((w) => w.name === s.weapon) || IAS.UNARMED;
      const dual = IAS.allowsOffhand(s.cls, s.skill, s.form, weapon);
      const offs = dual
        ? WEAPONS.filter((w) =>
            s.cls === 'a5f' ? IAS.canUse('a5f', s.skill, w) : IAS.canUse(s.cls, s.skill, w, true),
          )
        : [];
      const must = IAS.needsOffhand(s.skill);
      s.offhand = dual ? pick([...(must ? [] : ['']), ...offs.map((w) => w.name)], s.offhand) : '';
      const offhand = offs.find((w) => w.name === s.offhand) || null;
      const varies = Object.entries(IAS.VARIABLES).filter(([k]) =>
        k === 'offhandIAS' ? offhand : applies(k),
      );
      s.vary = pick(
        varies.map((v) => v[0]),
        s.vary,
      );
      const select = (name, label, opts) =>
        `<label>${label}<select name="${name}">${opts}</select></label>`;
      const number = (name, label, max) =>
        `<label>${label}<input type="number" name="${name}" min="0" max="${max}" value="${Number(s[name]) || 0}"></label>`;
      const focus = document.activeElement?.name;
      form.innerHTML =
        select(
          'cls',
          'Character',
          options([...Object.entries(D2.classNames), ...Object.entries(MERCS)], s.cls),
        ) +
        (IAS.isPlayer(s.cls)
          ? select(
              'form',
              'Form',
              options(
                IAS.formsFor(s.cls).map((f) => [
                  f,
                  { human: 'Human', bear: 'Werebear', wolf: 'Werewolf' }[f],
                ]),
                s.form,
              ),
            )
          : '') +
        select(
          'skill',
          'Skill',
          options(
            skills.map((k) => [k, k]),
            s.skill,
          ),
        ) +
        select(
          'weapon',
          'Weapon [WSM]',
          (bare ? options([['Unarmed', 'Unarmed']], s.weapon) : '') + byKind(mains, s.weapon),
        ) +
        (dual
          ? select(
              'offhand',
              'Off hand [WSM]',
              (must ? '' : options([['', 'None']], s.offhand)) + byKind(offs, s.offhand),
            )
          : '') +
        number('gearIAS', 'IAS on gear', 400) +
        number('weaponIAS', 'IAS on weapon', 120) +
        (offhand ? number('offhandIAS', 'IAS on off hand', 120) : '') +
        LEVELS.filter(([k]) => applies(k))
          .map(([k, l]) => number(k, `${l} level`, 60))
          .join('') +
        number('slow', 'Slowed by %', 50) +
        select(
          'vary',
          'Table shows',
          options(
            varies.map(([k, v]) => [k, v.label]),
            s.vary,
          ),
        ) +
        FLAGS.filter(([k]) => applies(k))
          .map(
            ([k, l]) =>
              `<label class="check"><input type="checkbox" name="${k}"${s[k] ? ' checked' : ''}> ${l}</label>`,
          )
          .join('');
      if (focus) $(`[name=${focus}]`, form)?.focus();
      results(weapon, offhand);
    };
    const results = (weapon, offhand) => {
      const buffs = Object.fromEntries(
        [...LEVELS, ...FLAGS, ['slow']]
          .filter(([k]) => applies(k))
          .map(([k]) => [k, typeof s[k] === 'boolean' ? s[k] : Number(s[k]) || 0]),
      );
      const cfg = {
        cls: s.cls,
        form: s.form,
        skill: s.skill,
        weapon,
        offhand,
        oneHanded: applies('oneHanded') && s.oneHanded,
        gearIAS: Number(s.gearIAS) || 0,
        weaponIAS: Number(s.weaponIAS) || 0,
        offhandIAS: Number(s.offhandIAS) || 0,
        buffs,
      };
      const now = Number(s[s.vary]) || 0,
        label = IAS.VARIABLES[s.vary].label;
      $('#list').innerHTML = `<div class="cols">${IAS.tables(cfg, s.vary)
        .map((t) => {
          const at = t.rows.filter((r) => r.value <= now).length - 1,
            next = t.rows[at + 1];
          return `<section>${t.title ? `<h2>${t.title}</h2>` : ''}<p class="answer">${IAS.format(t.now)} frames, ${IAS.perSecond(t.now).toFixed(2)} hits per second</p><p>${next ? `Next breakpoint at ${next.value} (${label}), ${next.value - now} more.` : 'This is the fastest you can reach by this route.'}</p>${table(
            [label, 'Frames per hit', 'Hits per second'],
            t.rows.map(
              (r, i) =>
                `<tr${i === at ? ' class="hit"' : ''}>${N(r.value)}<td>${IAS.format(r.hits)}</td>${N(IAS.perSecond(r.hits).toFixed(2))}</tr>`,
            ),
          )}</section>`;
        })
        .join('')}</div>`;
      save();
    };
    const read = (e) => {
      s[e.target.name] = e.target.type === 'checkbox' ? e.target.checked : e.target.value;
    };
    form.addEventListener('change', (e) => {
      if (e.target.type === 'number') return;
      read(e);
      draw();
    });
    form.addEventListener('input', (e) => {
      if (e.target.type !== 'number') return;
      read(e);
      results(
        WEAPONS.find((w) => w.name === s.weapon) || IAS.UNARMED,
        WEAPONS.find((w) => w.name === s.offhand) || null,
      );
    });
    draw();
  };

  // -- item calculators
  const AFFIX_BASES = [
    ...D2.trinkets,
    ...D2.bases.map((b) => ({ ...b, rare: true, craft: true })),
  ].map((b) => ({ ...b, sockets: b.sockets[2] }));
  const optgroups = (list, chosen, label = (b) => b.name) =>
    [...new Set(list.map((b) => b.kind))]
      .map(
        (k) =>
          `<optgroup label="${esc(k)}">${options(
            list.filter((b) => b.kind === k).map((b) => [b.code, label(b)]),
            chosen,
          )}</optgroup>`,
      )
      .join('');
  pages.affixes = () => {
    const s = (state.inputs.affix ||= {});
    const defaults = {
      code: 'amu',
      quality: 'rare',
      ilvl: 90,
      clvl: 90,
      chosen: [],
      q: '',
      locked: false,
    };
    for (const k in defaults) s[k] ??= defaults[k];
    main.innerHTML = `<h1>Affix calculator</h1><p>See what a magic, rare or crafted item can roll, and tick what you want to get the odds. If you tick several tiers of one stat, any of them counts.</p>
      <div class="form"></div><div id="odds" aria-live="polite"></div>
      <div class="bar"><input name="q" type="search" placeholder="Filter by name or stat" aria-label="Filter affixes" value="${esc(s.q)}"><label><input name="locked" type="checkbox"${s.locked ? ' checked' : ''}> Show affixes this item level cannot roll</label><button id="clear">Clear ticks</button></div><div id="list"></div>
      <p class="dim">One roll = the chance when the game picks one prefix or one suffix. Ethereal, sockets and staff mods are separate rolls. Staff mods: 31% none, 40% one, 20% two, 9% three skills; each is +1 (60%), +2 (30%) or +3 (10%).</p>`;
    const form = $('.form');
    const find = () => AFFIX_BASES.find((b) => b.code === s.code) || AFFIX_BASES[0];
    const inputs = () => {
      const base = find();
      const kinds = [
        ['magic', 'Magic'],
        ...(base.rare ? [['rare', 'Rare']] : []),
        ...(base.craft ? [['crafted', 'Crafted']] : []),
      ];
      if (!kinds.some((k) => k[0] === s.quality)) s.quality = 'magic';
      form.innerHTML = `<label>Base<select name="code">${optgroups(AFFIX_BASES, base.code)}</select></label><label>Quality<select name="quality">${options(kinds, s.quality)}</select></label>
        <label>${s.quality === 'crafted' ? 'Item level of the ingredient' : 'Item level'}<input name="ilvl" type="number" min="1" max="99" value="${esc(s.ilvl)}"></label>${s.quality === 'crafted' ? `<label>Your level<input name="clvl" type="number" min="1" max="99" value="${esc(s.clvl)}"></label>` : ''}`;
      draw();
    };
    const draw = () => {
      const base = find(),
        clamp = (v) => Math.min(99, Math.max(1, Number(v) || 1));
      const ilvl =
        s.quality === 'crafted' ? ITEMS.craftedLevel(clamp(s.clvl), clamp(s.ilvl)) : clamp(s.ilvl);
      const alvl = ITEMS.affixLevel(base, ilvl),
        q = s.q.trim().toLowerCase();
      const { prefixes, suffixes, automatic } = D2.affixes;
      const usable = (list) => list.filter((a) => ITEMS.fits(a, base, s.quality));
      const open = [...usable(prefixes), ...usable(suffixes)].filter((a) => ITEMS.inRange(a, alvl));
      const picked = open.filter((a) => s.chosen.includes(a.id));
      const block = (title, list) => {
        const all = usable(list),
          total = all
            .filter((a) => ITEMS.inRange(a, alvl))
            .reduce((n, a) => n + ITEMS.weight(a, base), 0);
        const order = [...new Set(all.map((a) => a.group))];
        const rows = all
          .filter((a) => has(q, a.name, a.text) && (s.locked || ITEMS.inRange(a, alvl)))
          .toSorted((a, b) => order.indexOf(a.group) - order.indexOf(b.group) || a.level - b.level);
        return `<section><h2>${title} (${rows.length})</h2>${
          rows.length
            ? table(
                ['', 'Affix', 'Needs ilvl', 'Level', 'One roll'],
                rows.map((a) => {
                  const on = ITEMS.inRange(a, alvl),
                    low = ITEMS.lowestItemLevel(a, base);
                  const need = low === null ? 'never' : low === 1 ? 'any' : low;
                  return `<tr${on ? '' : ' class="off"'}><td>${on ? `<input type="checkbox" data-affix="${a.id}" aria-label="Want ${esc(a.text)}"${s.chosen.includes(a.id) ? ' checked' : ''}>` : ''}</td><td>${colorDamage(a.text)}<br><span class="magic">${esc(a.name)}</span></td>${N(on || (low !== null && low > ilvl) || low === null ? need : 'too high')}${N(a.req)}${N(on ? ((100 * ITEMS.weight(a, base)) / total).toFixed(2) + '%' : '-')}</tr>`;
                }),
              )
            : '<p>None for this base and filter.</p>'
        }</section>`;
      };
      const auto = automatic.filter((a) => a.group === base.auto && ITEMS.inRange(a, alvl));
      $('#list').innerHTML =
        `<div class="cols two">${block('Prefixes', prefixes)}${block('Suffixes', suffixes)}</div>${auto.length ? `<h2>Automatic affix</h2><p>Every ${esc(base.name)} also gets one of these:</p>${bullets(auto.map((a) => a.text))}` : ''}`;
      const p = picked.length
        ? ITEMS.chance({
            base,
            quality: s.quality,
            ilvl,
            prefixes,
            suffixes,
            chosen: new Set(picked.map((a) => a.id)),
          })
        : null;
      const groups = new Map();
      picked.forEach((a) => {
        const g = groups.get(a.group);
        if (!g || a.req > g.req) groups.set(a.group, a);
      });
      $('#odds').innerHTML =
        `<p>${s.quality === 'crafted' ? `Crafted item level ${ilvl}. ` : ''}Affix level ${alvl}.${ilvl < base.qlvl ? ` This base counts as item level ${base.qlvl} at least.` : ''}</p>` +
        (p === null
          ? '<p>Tick one or more affixes for the odds.</p>'
          : p === 0
            ? '<p class="answer">These cannot be on one item.</p><p>An item holds at most one affix from each stat group, three prefixes and three suffixes (one of each if magic).</p>'
            : `<p class="answer">1 in ${num(Math.round(1 / p) || 1)}${p < 0.0001 ? '' : ` (${(100 * p).toPrecision(3)}%)`}</p><p>For each ${s.quality} ${esc(base.name)} of this item level. Required level ${ITEMS.requiredLevel(base, s.quality, [...groups.values()])} with only these affixes. Wanted: ${picked.map((a) => esc(a.text)).join('; ')}.</p>`);
      save();
    };
    form.addEventListener('input', (e) => {
      s[e.target.name] = e.target.value;
      if (e.target.tagName === 'SELECT') {
        const n = e.target.name;
        inputs();
        $(`[name=${n}]`, form).focus();
      } else draw();
    });
    $('.bar').addEventListener('input', (e) => {
      s[e.target.name] = e.target.type === 'checkbox' ? e.target.checked : e.target.value;
      draw();
    });
    $('#clear').addEventListener('click', () => {
      s.chosen = [];
      draw();
    });
    $('#list').addEventListener('change', (e) => {
      const id = e.target.dataset.affix;
      if (!id) return;
      toggle(s.chosen, id);
      draw();
      $(`[data-affix="${id}"]`)?.focus();
    });
    inputs();
  };

  pages.ring = () => {
    const s = (state.inputs.ring ||= {
      fcr: 10,
      ar: 120,
      str: 15,
      life: 20,
      cold: 18,
      light: 27,
      skipPoison: false,
    });
    s.rule ??= 'guide';
    const { stats: STATS, verdicts } = D2.ring;
    const side = (k) =>
      STATS.filter((x) => x.side === k)
        .map(
          (x) =>
            `<label>${x.label} (max ${x.max})<input name="${x.key}" type="number" min="0" max="200" value="${esc(s[x.key] || '')}"></label>`,
        )
        .join('');
    main.innerHTML = `<h1>Rare ring calculator</h1><p>Scores a rare ring by the community point system: each wanted stat gives 1 point for a high roll and half a point for a middle roll, up to 6. Enter the numbers as the ring shows them.</p>
      <h2>Suffixes</h2><div class="form pairs">${side('suffix')}</div><h2>Prefixes</h2><div class="form pairs">${side('prefix')}</div>
      <div class="bar"><label>Rule <select name="rule">${options(
        [
          ['guide', 'PvP guide: 66% and 33%, no leech'],
          ['traderie', 'Traderie: with leech'],
        ],
        s.rule,
      )}</select></label><label><input name="skipPoison" type="checkbox"${s.skipPoison ? ' checked' : ''}> Do not count Poison Resist (common in PvP)</label><button id="clear">Clear ring</button></div><div id="list" aria-live="polite"></div>
      <h2>Points table</h2><div id="points"></div><p>Everything else, such as leech alone, Maximum Damage, Magic Find or gold, scores nothing but still uses up a prefix or suffix. Good suffixes are the hard part: aim for three, such as Faster Cast Rate, Strength and Life.</p>
      <p class="dim">Points say how well a ring rolled, not whether its stats fit together. A 3-point ring that one build needs can sell for more than a mixed 5-point ring. Sources: ${link('https://us.forums.blizzard.com/en/d2r/t/general-guide-to-ring-valuation/162050', 'Blizzard forum guide')}, ${link('https://diablo2.io/forums/rare-ring-guide-ladder-t883855.html', 'diablo2.io guide')}, ${link('https://traderie.com/diablo2resurrected/guides/5-point-rings', 'Traderie guide')}.</p>`;
    const base = AFFIX_BASES.find((b) => b.code === 'rin'),
      { prefixes, suffixes } = D2.affixes;
    const draw = () => {
      const leech = s.rule === 'traderie';
      $('#points').innerHTML = table(
        ['Stat', 'Best roll', '1 point', 'Half a point'],
        [
          ...STATS.filter((x) => x.one).map((x) => {
            const t = ITEMS.ringThresholds(x, s.rule),
              fixed = x.key === 'fcr';
            return row([
              x.label,
              N(x.max),
              N(fixed ? x.max : t.one + '+'),
              N(fixed ? '-' : `${t.half}-${t.one - 1}`),
            ]);
          }),
          ...(leech
            ? [
                row([
                  'Life and mana leech together',
                  N('8 / 6'),
                  N('6+ and 6'),
                  N('any other pair'),
                ]),
              ]
            : []),
        ],
      );
      const r = ITEMS.ringScore(s, STATS, { rule: s.rule, skipPoison: s.skipPoison });
      const over = r.lines.filter((l) => l.over),
        crowded = r.prefixes > 3 || r.suffixes > 3;
      let extra = '';
      if (r.lines.length && !over.length && !crowded) {
        const tiers = ITEMS.ringAffixes(r.lines, prefixes, suffixes, base);
        if (tiers.every(Boolean)) {
          const req = Math.max(...tiers.map((t) => t.req));
          const p = ITEMS.chance({
            base,
            quality: 'rare',
            ilvl: 90,
            prefixes,
            suffixes,
            chosen: new Set(tiers.flatMap((t) => t.better)),
          });
          extra = `<p>Required level ${req} from these stats.${req <= 30 ? ' That suits low-level duels (level 30 and under), which can raise the price a lot.' : ''} About 1 in ${num(Number((1 / p).toPrecision(2)))} rare rings at item level 90 roll all of these tiers or better.</p>`;
        }
      }
      const rolled = (k) => r.lines.some((l) => l.key === k),
        melee = rolled('ar') || rolled('ll') || rolled('min');
      const use = rolled('fcr')
        ? melee
          ? 'It has both cast rate and melee stats, so it suits hybrid builds.'
          : 'Cast rate without melee stats: a caster ring.'
        : melee
          ? 'Melee stats without cast rate: a melee ring.'
          : '';
      $('#list').innerHTML = r.lines.length
        ? `<p class="answer">${r.total} ${r.total === 1 ? 'point' : 'points'}: ${verdicts.find(([min]) => r.total >= min)[1]}</p>
        ${over.length ? `<p><b>Check the numbers:</b> a rare ring cannot roll ${over.map((l) => `${l.value} ${esc(l.label.replace(' %', ''))} (max ${l.max})`).join(' or ')}. A crafted ring can, but this system is for rare rings.</p>` : ''}${crowded ? '<p><b>Check the numbers:</b> a rare ring has at most three suffixes and three prefixes.</p>' : ''}
        ${table(['Stat', 'Roll', 'Of best', 'Points'], [...r.lines.map((l) => row([l.label, N(l.value), N(Math.round((100 * l.value) / l.max) + '%'), N(l.one === undefined && leech ? 'see leech' : l.points)])), ...(leech && (rolled('ll') || rolled('ml')) ? [row(['Leech (needs both life and mana)', '<td></td>', '<td></td>', N(r.leech)])] : [])])}<p>${use}</p>${extra}`
        : '<p>Enter at least one stat.</p>';
      save();
    };
    main.querySelectorAll('.form, .bar').forEach((f) =>
      f.addEventListener('input', (e) => {
        s[e.target.name] = e.target.type === 'checkbox' ? e.target.checked : e.target.value;
        draw();
      }),
    );
    $('#clear').addEventListener('click', () => {
      STATS.forEach((x) => delete s[x.key]);
      $$('.form input').forEach((i) => (i.value = ''));
      draw();
    });
    draw();
  };

  const ARMOR = D2.bases.filter((b) => b.def);
  const DEFENDERS = [
    ...D2.uniques
      .filter((u) => u.def)
      .map((u) => ({
        id: 'u:' + u.name,
        label: u.name,
        kind: 'Uniques',
        code: u.code,
        def: u.def,
        tag: u.tag,
      })),
    ...D2.sets.flatMap((s) =>
      s.items
        .filter((i) => i.def)
        .map((i) => ({
          id: 's:' + i.name,
          label: i.name,
          kind: 'Set items',
          code: i.code,
          def: { ...i.def, eth: 'never' },
          tag: i.tag,
        })),
    ),
    ...D2.runewords.flatMap((r) =>
      r.variants
        .filter((v) => v.def)
        .map((v) => ({
          id: `r:${r.name}:${v.on}`,
          label: r.variants.length > 1 ? `${r.name} (${v.on})` : r.name,
          kind: 'Runewords',
          types: v.types,
          runes: r.runes.length,
          def: v.def,
        })),
    ),
  ];
  pages.defense = () => {
    const s = (state.inputs.defense ||= {});
    const defaults = {
      item: 'u:Shaftstop',
      code: 'uui',
      clvl: 90,
      superior: 0,
      edLo: 0,
      edHi: 0,
      flatLo: 0,
      flatHi: 0,
    };
    for (const k in defaults) s[k] ??= defaults[k];
    main.innerHTML = `<h1>Item defense calculator</h1><p>Defense range of a unique, set item, runeword or your own armor, with upgraded and ethereal versions.</p><div class="form"></div><div id="list"></div>
      <h2>How it works</h2><p>Found items with an Enhanced Defense roll always have the best base defense plus 1. Upgrading in the cube rolls the new base normally. Ethereal multiplies the base by 1.5 before Enhanced Defense. Flat defense is added last.</p><p class="dim">Dexterity, skills, and set bonuses for wearing several pieces are not included.</p>`;
    const form = $('.form');
    const field = (n, label, max) =>
      `<label>${label}<input name="${n}" type="number" min="0" max="${max}" value="${esc(s[n])}"></label>`;
    const custom = () => s.item === 'custom';
    const chosen = () => DEFENDERS.find((d) => d.id === s.item);
    const inputs = () => {
      if (!custom() && !chosen()) s.item = defaults.item;
      const item = chosen();
      const bases = custom()
        ? ARMOR
        : item.types
          ? ARMOR.filter(
              (b) => b.sockets[2] >= item.runes && item.types.some((t) => b.is.includes(t)),
            )
          : [];
      if (bases.length && !bases.some((b) => b.code === s.code))
        s.code = bases.reduce((a, b) => (b.def[1] > a.def[1] ? b : a)).code;
      form.innerHTML = `<label>Item<select name="item">${options([['custom', 'Any armor, own values']], s.item)}${[
        'Uniques',
        'Set items',
        'Runewords',
      ]
        .map(
          (k) =>
            `<optgroup label="${k}">${options(
              DEFENDERS.filter((d) => d.kind === k).map((d) => [d.id, d.label]),
              s.item,
            )}</optgroup>`,
        )
        .join('')}</select></label>
        ${bases.length ? `<label>Base<select name="code">${optgroups(bases, s.code, (b) => `${b.name} (${b.def.join('-')})`)}</select></label>` : ''}
        ${item?.types ? field('superior', 'Superior Enhanced Defense %', 15) : ''}${custom() ? field('edLo', 'Enhanced Defense %, low', 500) + field('edHi', 'Enhanced Defense %, high', 500) + field('flatLo', 'Flat defense, low', 2000) + field('flatHi', 'Flat defense, high', 2000) : ''}${item?.def.perLevel[1] ? field('clvl', 'Your level', 99) : ''}`;
      draw();
    };
    const draw = () => {
      const n = (k) => Math.max(0, Number(s[k]) || 0),
        item = chosen(),
        clvl = Math.min(99, n('clvl') || 1);
      const base = D2.bases.find((b) => b.code === (item?.code || s.code));
      let def = item?.def;
      if (custom()) {
        const pair = (a, b) => [Math.min(n(a), n(b)), Math.max(n(a), n(b))];
        def = {
          ed: pair('edLo', 'edHi'),
          flat: pair('flatLo', 'flatHi'),
          perLevel: [0, 0],
          eth: 'can',
        };
      }
      const superior = item?.types ? n('superior') : 0;
      if (superior) def = { ...def, ed: def.ed.map((v) => v + superior) };
      const raised = item?.types ? superior > 0 : def.ed[1] > 0;
      const steps = item?.types
        ? []
        : base.up.map((c) => D2.bases.find((b) => b.code === c)).filter(Boolean);
      const cell = (b, first, ethereal) => {
        const [lo, hi] = ITEMS.defense(b, def, { raised: first && raised, ethereal, clvl });
        return N(lo === hi ? num(lo) : `${num(lo)}-${num(hi)}`);
      };
      const can = { can: [true, true], never: [true, false], always: [false, true] }[def.eth];
      $('#list').innerHTML = `${table(
        [
          '',
          'Base',
          'Base defense',
          ...(can[0] ? ['Not ethereal'] : []),
          ...(can[1] ? ['Ethereal'] : []),
        ],
        [base, ...steps].map((b, i) =>
          row([
            i ? 'Upgraded' : item?.types || custom() ? 'Made' : 'Found',
            `<b>${esc(b.name)}</b>`,
            N(b.def.join('-')),
            ...(can[0] ? [cell(b, !i, false)] : []),
            ...(can[1] ? [cell(b, !i, true)] : []),
          ]),
        ),
      )}
        <p>Enhanced Defense ${def.ed[0] === def.ed[1] ? def.ed[0] : def.ed.join('-')}%, flat defense ${def.flat[0] === def.flat[1] ? def.flat[0] : def.flat.join(' to ')}${def.perLevel[1] ? `, plus ${def.perLevel[1] / 8} per level` : ''}.${def.eth === 'never' ? (item.kind === 'Set items' ? ' Set items are never ethereal.' : ' Indestructible items are never ethereal.') : ''}${item?.tag ? tag(item.tag) : ''}</p>`;
      save();
    };
    form.addEventListener('input', (e) => {
      s[e.target.name] = e.target.value;
      if (e.target.tagName === 'SELECT') {
        const name = e.target.name;
        inputs();
        $(`[name=${name}]`, form).focus();
      } else draw();
    });
    inputs();
  };

  pages.hit = () => {
    const s = (state.inputs.hit ||= {});
    const defaults = {
      level: 90,
      ar: 5000,
      less: 0,
      ignore: false,
      target: 'Baal:2',
      kind: 'normal',
      defLevel: 85,
      defense: 1500,
      block: 0,
      running: false,
    };
    for (const k in defaults) s[k] ??= defaults[k];
    main.innerHTML = `<h1>Chance to hit calculator</h1><p>How often your attacks land, and how much Attack Rating the next steps cost. Use the Attack Rating on your character sheet for the skill you attack with.</p><div class="form"></div><div id="list"></div>
      <h2>How it works</h2><p>Chance = 2 x your level / (your level + their level) x Attack Rating / (Attack Rating + defense), rounded down at each step, from 5% to 95%. Spells, Smite, Guided Arrow, Lightning Fury and Lightning Bolt always hit.</p><p>To see how often another player hits you, enter their numbers as yours. More rules are on the <a href="#mechanics">Combat mechanics</a> page.</p>`;
    const form = $('.form');
    const field = (n, label, max) =>
      `<label>${label}<input name="${n}" type="number" min="0" max="${max}" value="${esc(s[n])}"></label>`;
    const check = (n, label) =>
      `<label class="check"><input name="${n}" type="checkbox"${s[n] ? ' checked' : ''}> ${label}</label>`;
    const boss = () => {
      const [name, difficulty] = s.target.split(':');
      const b = D2.bosses.find((x) => x.name === name);
      return b && { kind: 'boss', level: b.level[difficulty], defense: b.defense[difficulty] };
    };
    const inputs = () => {
      if (!['monster', 'player'].includes(s.target) && !boss()) s.target = defaults.target;
      const own = s.target === 'monster' || s.target === 'player';
      form.innerHTML = `${field('level', 'Your level', 99)}${field('ar', 'Your Attack Rating', 999999)}${field('less', '-% Target Defense', 100)}<label>Target<select name="target">${options(
        [
          ['monster', 'Monster, own values'],
          ['player', 'Another player'],
        ],
        s.target,
      )}${['Normal', 'Nightmare', 'Hell']
        .map(
          (d, i) =>
            `<optgroup label="${d}">${options(
              D2.bosses
                .filter((b) => i === 2 || b.level[2] < 110)
                .map((b) => [`${b.name}:${i}`, `${b.name} (${d})`]),
              s.target,
            )}</optgroup>`,
        )
        .join('')}</select></label>${
        s.target === 'monster'
          ? `<label>Kind<select name="kind">${options(
              [
                ['normal', 'Normal or minion'],
                ['unique', 'Champion or unique'],
                ['boss', 'Super unique or boss'],
              ],
              s.kind,
            )}</select></label>`
          : ''
      }${own ? field('defLevel', 'Their level', 110) + field('defense', 'Their defense', 999999) : ''}${field('block', 'Their chance to block %', 75)}${check('ignore', "Ignore Target's Defense")}${s.target === 'player' ? check('running', 'Running, and you attack in melee') : ''}`;
      draw();
    };
    const draw = () => {
      const n = (k, low, high) => Math.min(high, Math.max(low, Math.floor(Number(s[k]) || 0)));
      const you = {
        level: n('level', 1, 99),
        ar: n('ar', 0, 999999),
        lessDefense: n('less', 0, 100),
        ignoreDefense: s.ignore,
      };
      const target = boss() || {
        kind: s.target === 'player' ? 'player' : s.kind,
        level: n('defLevel', 1, 110),
        defense: n('defense', 0, 999999),
        running: s.running,
      };
      const chance = COMBAT.hitChance(you, target);
      const block = COMBAT.blockChance(n('block', 0, 75), target);
      const lands = (hit) => N(`${Math.round(hit * (100 - block)) / 100}%`);
      const steps = [1, 2, 3, 5, 10, 15, 20, 30]
        .map((more) => chance + more)
        .filter((c) => c <= 95)
        .map((c) => [c, COMBAT.ratingFor(c, you, target)])
        .filter(([, ar]) => ar !== null);
      const notes = [
        boss() && `Level ${target.level}, ${num(target.defense)} defense.`,
        block && `${Math.round(chance * (100 - block)) / 100}% get past the block too.`,
        you.lessDefense &&
          ['boss', 'player'].includes(target.kind) &&
          '-% Target Defense counts half against this target.',
        you.ignoreDefense &&
          target.kind !== 'normal' &&
          "Ignore Target's Defense does not work on this target.",
      ].filter(Boolean);
      $('#list').innerHTML =
        `<p class="answer">${chance}% chance to hit</p>${notes.length ? `<p>${notes.join(' ')}</p>` : ''}${
          steps.length
            ? `<h2>To hit more often</h2>${table(
                [
                  'Chance to hit',
                  'Attack Rating',
                  'More than now',
                  ...(block ? ['After block'] : []),
                ],
                steps.map(([c, ar]) =>
                  row([
                    N(c + '%'),
                    N(num(ar)),
                    N('+' + num(ar - you.ar)),
                    ...(block ? [lands(c)] : []),
                  ]),
                ),
              )}`
            : chance < 95
              ? '<p>More Attack Rating does not help here: their level is too far above yours.</p>'
              : ''
        }`;
      save();
    };
    form.addEventListener('input', (e) => {
      s[e.target.name] = e.target.type === 'checkbox' ? e.target.checked : e.target.value;
      if (e.target.name === 'target') inputs();
      else draw();
    });
    inputs();
  };

  pages.mechanics = () => {
    const wounds = [30, 45, 60, 75, 90, 99].map((l) => {
      const life = COMBAT.openWounds(l);
      return row([N(l), ...[1, 2, 4, 8].map((part) => N(num(Math.floor(life / part))))]);
    });
    const steal = D2.bosses.map((b) =>
      row([
        esc(b.name),
        ...b.drain.map((drain, i) =>
          N(i < 2 && b.level[2] >= 110 ? '-' : drain ? `${Math.round(drain / (i + 1))}%` : 'None'),
        ),
      ]),
    );
    main.innerHTML = `<h1>Combat mechanics</h1><p>What happens between your swing and their life bar. For your own numbers, use the calculators for <a href="#hit">chance to hit</a>, <a href="#block">block</a> and <a href="#ias">attack speed</a>.</p>
      ${D2.mechanics.map((m) => `<h2>${esc(m.title)}</h2>${m.text ? `<p>${esc(m.text)}</p>` : ''}${m.rows.length ? plain(m.rows, m.head) : ''}`).join('')}
      <h2>Open Wounds</h2><p>Life lost over 8 seconds, by your level. No resistance or reduction lowers it. A new wound restarts the 8 seconds and does not stack.</p>${table(['Your level', 'Monsters', 'Champions and uniques', 'Players', 'Players, ranged'], wounds)}
      <h2>Steal from bosses</h2><p>How much of your life and mana steal % works on each boss, with the difficulty cut included.</p>${table(['Boss', 'Normal', 'Nightmare', 'Hell'], steal)}
      <p class="dim">Percentages and penalties are from the patch 3.4 game tables. The rest follows the decompiled original game, which Resurrected builds on. Patch 2.4 also added diminishing returns to hit recovery between players, and Blizzard published no figures for them, so the interrupt table may not hold in PvP.</p>`;
  };

  pages.block = () => {
    const s = (state.inputs.block ||= {
      cls: 'pal',
      level: 90,
      shield: 'Monarch',
      bonus: 0,
      dex: 100,
    });
    const shields = D2.bases.filter((b) => b.block);
    main.innerHTML = `<h1>Chance to block calculator</h1><p>Chance = shield block x (Dexterity - 15) / (2 x level), up to 75%. It falls to a third while you run.</p><div class="form"></div><div id="list"></div>`;
    const draw = () => {
      const usable = shields.filter((b) => !b.cls || b.cls === s.cls);
      if (!usable.some((b) => b.name === s.shield)) s.shield = 'Monarch';
      $('.form').innerHTML =
        `<label>Class<select name="cls">${options(Object.entries(D2.classNames), s.cls)}</select></label><label>Level<input name="level" type="number" min="1" max="99" value="${esc(s.level)}"></label><label>Shield<select name="shield">${options(
          usable.map((b) => [b.name, b.name]),
          s.shield,
        )}</select></label><label>Bonus block % (item, Holy Shield)<input name="bonus" type="number" min="0" max="200" value="${esc(s.bonus)}"></label><label>Dexterity<input name="dex" type="number" min="0" max="999" value="${esc(s.dex)}"></label>`;
      answer();
    };
    const answer = () => {
      const level = Math.min(99, Math.max(1, Number(s.level) || 1));
      const total =
        D2.bases.find((b) => b.name === s.shield).block +
        D2.classes.find((c) => c.code === s.cls).block +
        (Number(s.bonus) || 0);
      const chance = Math.max(
        0,
        Math.min(75, Math.floor((total * ((Number(s.dex) || 0) - 15)) / (2 * level))),
      );
      $('#list').innerHTML =
        `<p class="answer">${chance}% chance to block now. You need ${Math.ceil((150 * level) / total) + 15} Dexterity for 75%.</p><p>Shield block with class bonus: ${total}%.</p>`;
      save();
    };
    $('.form').addEventListener('input', (e) => {
      s[e.target.name] = e.target.value;
      if (e.target.name === 'cls') draw();
      else answer();
    });
    draw();
  };

  pages.classes = () => {
    main.innerHTML = `<h1>Classes</h1>
      <h2>Starting attributes and gains</h2>${table(
        [
          'Class',
          'Str',
          'Dex',
          'Vit',
          'Eng',
          'Life',
          'Mana',
          'Life / Mana / Stamina per level',
          'Life per Vit',
          'Mana per Eng',
          'Stamina per Vit',
          'Skill trees',
        ],
        D2.classes.map((c) =>
          row([
            `<b>${c.name}</b>`,
            N(c.str),
            N(c.dex),
            N(c.vit),
            N(c.int),
            N(c.life),
            N(c.mana),
            N(c.perLevel.join(' / ')),
            ...c.perPoint.map(N),
            esc(c.tabs.join(', ')),
          ]),
        ),
      )}
      <h2>Total points</h2><p>110 skill points: 98 from levels, 3 Den of Evil, 3 Radament, 6 Izual. 505 stat points: 490 from levels, 15 Lam Esen's Tome.</p>`;
  };

  pages.leveling = () => {
    const total = D2.xp[D2.xp.length - 1][1],
      run = D2.speedrun;
    main.innerHTML = `<h1>Leveling</h1><p>Where to level, a fast route through each act, and the experience every level needs. Map directions are under <a href="#acts">Acts, maps and waypoints</a>.</p>
      <div class="cols two">${section('Best places to level', plain(D2.leveling.power, ['Level', 'Where']))}${section('Best act for your level', plain(D2.leveling.bestAct, ['', 'Act 1', 'Act 2', 'Act 3', 'Act 4', 'Act 5']) + '<p>Offline, /players 8 gives the most experience.</p>')}</div>
      <h2>Fast route</h2><div class="cols two">${run.acts.map((a) => `<section><h3>${a.name}</h3><ol>${a.route.map((x) => `<li>${esc(x)}</li>`).join('')}</ol><p><b>Tips</b></p>${bullets(a.tips)}</section>`).join('')}</div>
      <div class="cols two">${section('What to shop for on the way', bullets(run.shop))}${section('General tips', bullets(run.tips))}</div>
      <h2>Sample builds</h2><ul>${run.builds.map(([n, t]) => `<li><b>${esc(n)}:</b> ${esc(t)}</li>`).join('')}</ul>
      <h2>Experience points (XP)</h2><p>The rate is the share of monster experience you keep at that level, before the level difference penalty.</p>${table(
        ['Level', 'To next level', 'Total for next level', 'Share of level 99', 'Rate'],
        D2.xp.map(([l, t, rate], i) =>
          row([
            N(l),
            N(num(t - (i ? D2.xp[i - 1][1] : 0))),
            N(num(t)),
            N(((100 * t) / total).toFixed(l < 60 ? 4 : 1) + '%'),
            N(((100 * rate) / 1024).toFixed(rate < 100 ? 2 : 0) + '%'),
          ]),
        ),
      )}`;
  };

  pages.mercs = () => {
    main.innerHTML = `<h1>Mercenaries</h1><p>RotW rules. In Reign of the Warlock Act 2 offers all six auras from Nightmare on. In LoD, Thorns, Holy Freeze and Might are Nightmare only, and Nightmare has only those three.</p>${table(
      ['Act', 'Mercenary', 'Skills', 'Hire in (from level)'],
      D2.mercs.map((m) =>
        row([
          N(m.act),
          m.name,
          esc(m.skills.join(', ')),
          Object.entries(m.difficulties)
            .map(([d, l]) => `${d} (${l})`)
            .join(', '),
        ]),
      ),
    )}`;
  };

  // -- world
  const zoneName = (i) =>
    D2.zones[i]
      .map((id) => D2.areas.find((a) => a.id === id)?.name)
      .filter(Boolean)
      .join(', ');
  pages.acts = (query) => {
    shell(
      'Acts, maps and waypoints',
      `<p>Level of the monsters in each area, where the waypoints are, and the way to the next area. Directions count from the entrance. ${D2.directionLegend.map(([a, b]) => `<b>${a}:</b> ${b}`).join(' ')}</p>`,
    );
    filtered(
      `${Q}<label>Act <select name="act"><option value="">All</option>${options([1, 2, 3, 4, 5].map((n) => [n, n]))}</select></label><label><input name="top" type="checkbox"> Hell level 85</label><label><input name="wp" type="checkbox"> Waypoint</label><label>Not immune to <select name="im"><option value="">-</option>${options(['Physical', 'Magic', 'Fire', 'Lightning', 'Cold', 'Poison'].map((n) => [n, n]))}</select></label>`,
      (f) => {
        const rows = nameFirst(
          D2.areas.filter(
            (a) =>
              has(f.q, a.name, a.dir) &&
              (!f.act || a.act === Number(f.act)) &&
              (!f.top || a.levels?.[2] >= 85) &&
              (!f.wp || a.wp) &&
              (!f.im || (a.levels && !a.immune.includes(f.im))),
          ),
          f.q,
        );
        const acts = f.q ? [0] : [1, 2, 3, 4, 5].filter((n) => rows.some((a) => a.act === n));
        return [
          acts
            .map(
              (act) =>
                (act ? `<h2>Act ${act}</h2>` : '') +
                table(
                  [
                    'Area',
                    'Normal',
                    'NM',
                    'Hell',
                    'Way to the next area',
                    'Immune monsters in Hell',
                  ],
                  rows
                    .filter((a) => !act || a.act === act)
                    .map((a) =>
                      row([
                        `<td class="nw name">${esc(a.name)}${a.wp ? ' ' + icon('wp', 'Waypoint') : ''}</td>`,
                        ...(a.levels
                          ? a.levels.map((l) => `<td class="n${l >= 85 ? ' hit' : ''}">${l}</td>`)
                          : ['<td class="dim" colspan="3">no monsters</td>']),
                        esc(a.dir || ''),
                        immune(a.immune),
                      ]),
                    ),
                  true,
                ),
            )
            .join('') +
            '<p class="dim">Immunities come from the normal monster list of each area. Bosses, minions they bring and random unique modifiers can add more.</p>',
          rows.length,
        ];
      },
      query,
    );
  };

  pages.quests = (query) => {
    shell(
      'Quests and rewards',
      '<p>You get each reward once per difficulty. Required quests open the way to the next act or difficulty.</p>',
    );
    const permanent = [
      ['Skill points', 'Den of Evil 1, Radament 1, Izual 2', 4],
      ['Stat points', "Lam Esen's Tome", 5],
      ['Life', 'The Golden Bird', 20],
      ['All resistances', 'Prison of Ice', 10],
      ['Respecs', 'Den of Evil', 1],
    ];
    filtered(
      `${Q}<label>Act <select name="act"><option value="">All</option>${options([1, 2, 3, 4, 5].map((n) => [n, n]))}</select></label><label><input name="required" type="checkbox"> Required</label>`,
      (f) => {
        const rows = nameFirst(
          D2.quests.filter(
            (q) =>
              has(f.q, q.name, q.area, q.task, q.reward) &&
              (!f.act || q.act === Number(f.act)) &&
              (!f.required || q.required),
          ),
          f.q,
        );
        const summary = `<h2>Permanent rewards</h2>${table(
          ['Reward', 'From', 'Per difficulty', 'All three'],
          permanent.map(([what, from, n]) => row([what, from, N(n), N(3 * n)])),
        )}`;
        const acts = [1, 2, 3, 4, 5].filter((n) => rows.some((q) => q.act === n));
        return [
          (f.q || f.act || f.required ? '' : summary) +
            acts
              .map(
                (act) =>
                  `<h2>Act ${act}</h2>${table(
                    ['Quest', 'Where', 'What to do', 'Reward'],
                    rows
                      .filter((q) => q.act === act)
                      .map((q) =>
                        row([
                          `<b>${esc(q.name)}</b>${q.required ? ' <span class="tag">Required</span>' : ''}`,
                          `<a href="#acts/${encodeURIComponent(q.area)}">${esc(q.area)}</a>`,
                          esc(q.task),
                          esc(q.reward),
                        ]),
                      ),
                    true,
                  )}`,
              )
              .join(''),
          rows.length,
        ];
      },
      query,
    );
  };

  pages.shrines = () => {
    const time = (s) =>
      s ? (s < 60 ? `${s} s` : `${Math.floor(s / 60)} min${s % 60 ? ` ${s % 60} s` : ''}`) : '-';
    main.innerHTML = `<h1>Shrines</h1><p>You can have one timed shrine at a time. A new one replaces it, and so does a curse. A shrine also removes a curse from you.</p>${table(
      ['Shrine', 'What it does', 'Lasts', 'Works again after'],
      D2.shrines.map((s) =>
        row([
          `<b>${esc(s.name)}</b>`,
          esc(s.effect),
          N(time(s.lasts)),
          N(s.reset ? time(s.reset) : 'never'),
        ]),
      ),
    )}`;
  };

  pages.terror = () => {
    const t = D2.terror,
      cap = (s) => s[0].toUpperCase() + s.slice(1);
    main.innerHTML = `<h1>Terror zones</h1><p>A new group every ${t.minutes} minutes. Monsters are ${t.boost} levels above your level and give ${t.xp}% more experience, within these monster level limits: ${Object.entries(
      t.bounds,
    )
      .map(([d, b]) => `${cap(d)} ${b.join('-')}`)
      .join(', ')}.</p>
      <h2>Groups</h2>${table(
        ['Act', 'Areas', 'Hell level', 'Immune in Hell'],
        D2.zones.map((ids, i) => {
          const list = ids.map((id) => D2.areas.find((a) => a.id === id)).filter((a) => a?.levels);
          return row([
            N(list[0].act),
            esc(zoneName(i)),
            N(
              [
                ...new Set([
                  Math.min(...list.map((a) => a.levels[2])),
                  Math.max(...list.map((a) => a.levels[2])),
                ]),
              ].join('-'),
            ),
            immune([...new Set(list.flatMap((a) => a.immune))]),
          ]);
        }),
        true,
      )}
      <h2>Heralds of Terror</h2><p>Hell only. Any kill in a terror zone can call one, and each one that spawns raises the next tier. Lightning strikes the corpse 5 seconds before it arrives.</p>${table(
        ['Tier', 'Extra life', 'Extra damage', 'Minions', 'Modifiers'],
        t.tiers.map((r, i) => row([N(i + 1), N(r[0] + '%'), N(r[1] + '%'), N(r[2]), N(r[3])])),
      )}
      <p>To terrorize a whole act yourself, use a <a href="#tokens">Worldstone Shard</a>.</p>`;
  };

  // -- events
  const uniqueCards = (test) =>
    `<div class="tips">${D2.uniques
      .filter(test)
      .map((u) => itemCard(u, 'unique'))
      .join('')}</div>`;

  pages.clone = () => {
    main.innerHTML = `<h1>Diablo Clone</h1><p>A stronger Diablo that drops Annihilus. Hell only.</p>
      <h2>How to call him</h2><ul><li><b>Offline:</b> sell one Stone of Jordan to a vendor. He replaces the next super unique you meet.</li><li><b>Online:</b> Stones of Jordan sold across the region move the messages below. After the last one, he replaces the next super unique you meet.</li></ul>
      <h2>Messages, in order</h2><ol>${D2.farming.cloneMessages.map((m) => `<li>${esc(m)}</li>`).join('')}</ol><p>Type /uberdiablo in chat for the current stage.</p>
      <h2>Reward</h2>${uniqueCards((u) => u.name === 'Annihilus')}`;
  };

  pages.pandemonium = () => {
    const f = D2.farming.pandemonium;
    main.innerHTML = `<h1>Pandemonium event</h1><p>Hell only. Collect keys, then organs, then fight Uber Mephisto, Uber Diablo and Uber Baal in Uber Tristram.</p>
      <div class="cols">${section('1. Keys', plain(f.keys, ['Kill', 'In', 'Get']) + '<p>Cube three different keys in Harrogath to open one random portal.</p>')}${section('2. Organs', plain(f.organs, ['Portal', 'Boss', 'Get']) + '<p>Cube three different organs in Harrogath to open Uber Tristram.</p>')}</div>
      <h2>3. Reward</h2>${uniqueCards((u) => u.name === 'Hellfire Torch')}`;
  };

  pages.ancients = () => {
    const f = D2.farming;
    main.innerHTML = `<h1>Colossal Ancients</h1><p>Hell only, Reign of the Warlock. Cube all five statues to open the Colossal Summit. The last Ancient you kill decides the jewel.</p>
      <div class="cols">${section('Statues', plain(f.statues, ['Boss', 'Statue']) + `<p>${D2.notes.statues}</p>`)}${section('Who drops what', plain(f.colossalJewels, ['Killed last', 'Jewel']) + '<p>You can wear only one of these jewels at a time.</p>')}</div>
      <h2>Jewels</h2>${uniqueCards((u) => u.code === 'cjw')}`;
  };

  // -- extra
  pages.glossary = () => {
    main.innerHTML = `<h1>Glossary</h1>${plain(D2.glossary, ['Term', 'Meaning'])}`;
  };

  pages.changelog = () => {
    main.innerHTML = `<h1>Changelog</h1><p>What each Diablo II: Resurrected patch changed.</p>${D2.whatsNew.map((n) => `<h2>${esc(n.title)}</h2>${bullets(n.points)}<p>${link(n.url, "Blizzard's notes")}</p>`).join('')}`;
  };

  pages.tools = () => {
    main.innerHTML = `<h1>Third-party tools and services</h1><div class="cols">${D2.links.map(([t, l]) => section(t, `<ul>${l.map(([n, u]) => `<li>${link(u, n)}</li>`).join('')}</ul>`)).join('')}</div>
      <h2>Credits</h2><p>This page is built with the work of others.</p>${table(
        ['Used for', 'Source'],
        D2.credits.map(([w, n, u]) => row([esc(w), link(u, n)])),
      )}<p class="dim">Game data from ${D2.season.dataDate}. Diablo and its artwork belong to Blizzard Entertainment. This is a fan page.</p>
      <h2>Saved data</h2><p>Your owned runes, starred runewords and calculator inputs are stored in this browser only.</p><button id="reset">Delete saved data</button>`;
    $('#reset').addEventListener('click', () => {
      if (confirm('Delete your owned runes, starred runewords and calculator inputs?')) {
        try {
          localStorage.removeItem(KEY);
        } catch {
          /* nothing stored */
        }
        location.reload();
      }
    });
  };

  // ---- navigation ------------------------------------------------------------------
  // [page, name, optional abbreviations]
  const NAV = [
    ['', [['quick', 'Quick reference']]],
    [
      'Character Classes',
      [
        ['classes', 'Classes'],
        ['leveling', 'Leveling', 'XP'],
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
        ['clone', 'Diablo Clone'],
        ['pandemonium', 'Pandemonium event'],
        ['ancients', 'Colossal Ancients'],
      ],
    ],
    [
      'Items',
      [
        ['items', 'Base items'],
        ['uniques', 'Unique items'],
        ['sets', 'Set items'],
        ['charms', 'Charms'],
        ['gems', 'Gems'],
        ['runes', 'Runes'],
        ['tokens', 'Tokens, keys and shards'],
        ['runewords', 'Runewords'],
        ['cube', 'Cube recipes and crafting'],
        ['belts', 'Belts and potion slots'],
        ['farming', 'Item farming'],
        ['vendors', 'Vendor shopping'],
        ['gambling', 'Gambling'],
      ],
    ],
    [
      'Calculators',
      [
        ['ias', 'Attack speed calculator', 'IAS, EIAS'],
        ['hit', 'Chance to hit calculator', 'AR'],
        ['block', 'Chance to block calculator'],
        ['affixes', 'Affix calculator', 'magic, rare, crafted'],
        ['ring', 'Rare ring calculator'],
        ['defense', 'Item defense calculator'],
      ],
    ],
    [
      'Extra',
      [
        ['glossary', 'Glossary'],
        ['changelog', 'Changelog'],
        ['tools', 'Third-party tools and services'],
      ],
    ],
  ];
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
  $('.brand').insertAdjacentHTML('afterbegin', icon('rune-ber'));
  $('#version').textContent = `Patch ${D2.season.patch}, Season ${D2.season.ladder}`;
  $('#nav').innerHTML = NAV.map(
    ([g, items]) =>
      (g ? `<h2>${g}</h2>` : '') +
      items
        .map(
          ([id, l, short]) => `<a href="#${id}">${l}${short ? ` <small>${short}</small>` : ''}</a>`,
        )
        .join(''),
  ).join('');
  $('#jump').innerHTML = NAV.map(([g, items]) =>
    g ? `<optgroup label="${g}">${options(items)}</optgroup>` : options(items),
  ).join('');
  $('#jump').addEventListener('change', (e) => {
    location.hash = e.target.value;
  });

  function go() {
    const [id, ...rest] = location.hash.slice(1).split('/');
    if (id === 'main') return;
    if (Object.hasOwn(MOVED, id)) {
      location.replace('#' + [MOVED[id], ...rest].join('/'));
      return;
    }
    const page = Object.hasOwn(pages, id) ? id : 'quick';
    let query = '';
    try {
      query = decodeURIComponent(rest.join('/'));
    } catch {
      /* malformed link: open the page unfiltered */
    }
    hideTip();
    pages[page](query);
    $$('#nav a').forEach((a) =>
      a.hash === '#' + page
        ? a.setAttribute('aria-current', 'page')
        : a.removeAttribute('aria-current'),
    );
    $('#jump').value = page;
    document.title = `${$('h1').textContent} - D2R Cheat Sheet`;
    scrollTo(0, 0);
  }
  addEventListener('hashchange', go);

  // ---- search ------------------------------------------------------------------------
  const index = [
    ...NAV.flatMap(([, items]) =>
      items.map(([id, l, short]) => [l, 'Page' + (short ? ': ' + short : ''), id]),
    ),
    ...D2.runewords.map((r) => [
      r.name,
      'Runeword',
      'runewords/' + encodeURIComponent(r.name),
      'w:' + r.name,
      'runeword',
    ]),
    ...D2.uniques.map((u) => [
      u.name,
      'Unique ' + u.base,
      'uniques/' + encodeURIComponent(u.name),
      'u:' + u.name,
      'unique',
    ]),
    ...D2.sets.flatMap((s) => [
      [s.name, 'Set', 'sets/' + encodeURIComponent(s.name)],
      ...s.items.map((i) => [
        i.name,
        'Set ' + i.base,
        'sets/' + encodeURIComponent(i.name),
        's:' + i.name,
        'set',
      ]),
    ]),
    ...D2.bases.map((b) => [b.name, 'Item, ' + b.kind, 'items/' + encodeURIComponent(b.name)]),
    ...D2.areas.map((a) => [a.name, 'Area, act ' + a.act, 'acts/' + encodeURIComponent(a.name)]),
    ...D2.quests.map((q) => [
      q.name,
      'Quest, act ' + q.act,
      'quests/' + encodeURIComponent(q.name),
    ]),
    ...D2.shrines.map((s) => [s.name + ' Shrine', s.effect, 'shrines']),
    ...D2.runes.map((r) => [r.name + ' rune', 'Rune', 'runes', 'r:' + r.name, 'rune']),
    ...D2.cube.map((c) => [c.out, 'Cube: ' + c.in, 'cube/' + encodeURIComponent(c.out)]),
    ...D2.glossary.map((g) => [g[0], g[1], 'glossary']),
  ];
  const box = $('#search'),
    results = $('#results');
  let active = -1;
  const close = () => {
    hideTip();
    results.hidden = true;
    active = -1;
  };
  box.addEventListener('input', () => {
    const q = box.value.trim().toLowerCase();
    active = -1;
    if (!q) return close();
    const words = q.split(/\s+/);
    const hits = index
      .filter(([l, k]) => words.every((w) => `${l} ${k}`.toLowerCase().includes(w)))
      .toSorted(
        (a, b) =>
          b[0].toLowerCase().startsWith(q) - a[0].toLowerCase().startsWith(q) ||
          b[0].toLowerCase().includes(q) - a[0].toLowerCase().includes(q),
      )
      .slice(0, 30);
    results.innerHTML = hits.length
      ? hits
          .map(
            ([l, k, h, tip, color]) =>
              `<a href="#${h}"${tip ? ` class="${color}" data-tip="${esc(tip)}"` : ''}>${esc(l)}<small>${esc(k)}</small></a>`,
          )
          .join('')
      : '<p>No match. To search item stats, use the filter on the Unique items, Set items or Runewords page.</p>';
    results.hidden = false;
  });
  box.addEventListener('keydown', (e) => {
    const links = $$('a', results);
    if (e.key === 'Escape') {
      box.value = '';
      close();
    }
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (!links.length) return;
      active = (active + (e.key === 'ArrowDown' ? 1 : -1) + links.length) % links.length;
      links.forEach((l, i) => l.classList.toggle('on', i === active));
      links[active].scrollIntoView({ block: 'nearest' });
      hideTip();
      if (links[active].dataset.tip) showTip(links[active]);
    }
    if (e.key === 'Enter' && links.length) {
      links[Math.max(0, active)].click();
    }
  });
  results.addEventListener('click', (e) => {
    if (e.target.closest('a')) {
      box.value = '';
      close();
      box.blur();
    }
  });
  document.addEventListener('click', (e) => {
    if (!e.target.closest('.search')) close();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === '/' && !/INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName)) {
      e.preventDefault();
      box.focus();
    }
  });

  go();
})();
