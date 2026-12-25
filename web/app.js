(function () {
  "use strict";
  const $ = (s, root = document) => root.querySelector(s);
  const $$ = (s, root = document) => [...root.querySelectorAll(s)];
  const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
  const num = (n) => n.toLocaleString("en-US");
  const TIER = ["Normal", "Exceptional", "Elite"];
  const cls = (c) => D2.classNames[c] || "Mercenary";
  const main = $("#main");

  // ---- saved state ---------------------------------------------------------
  const KEY = "d2r-rotw-cheatsheet";
  const state = { runes: {}, favorites: [], found: [], inputs: {} };
  try { Object.assign(state, JSON.parse(localStorage.getItem(KEY)) || {}); } catch { /* storage blocked or damaged: start empty */ }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* the page still works without storage */ } };
  const toggle = (list, value) => { const i = list.indexOf(value); if (i < 0) list.push(value); else list.splice(i, 1); save(); };

  // ---- html helpers ----------------------------------------------------------
  const icon = (key, alt = "") => (D2.icons[key] ? `<img class="icon" src="${D2.icons[key]}" alt="${esc(alt)}">` : "");
  const rune = (name, dimmed, plain) => `<span class="r rune${dimmed ? " no" : ""}"${plain ? "" : ` data-tip="r:${name}"`}>${icon("rune-" + name.toLowerCase())} ${name}</span>`;
  const stats = (lines) => `<ul class="stats">${lines.map((l) => `<li>${esc(l)}</li>`).join("")}</ul>`;
  const tag = (t) => (t ? ` <span class="tag now" title="Changed in patch 3.4. Online non-ladder and LoD have the older version.">3.4 ladder/offline</span>` : "");
  const colorDamage = (text) => esc(text).replace(/\b(Fire|Cold|Lightning|Poison|Magic|Physical)\b(?! Items)/g, '<span class="$1">$1</span>');
  const table = (head, rows, wide) =>
    `<div class="scroll${wide ? " wide-wrap" : ""}"><table${wide ? ' class="wide"' : ""}><thead><tr>${head.map((h) => (h.startsWith("<th") ? h : `<th>${h}</th>`)).join("")}</tr></thead><tbody>${rows.join("")}</tbody></table></div>`;
  const row = (cells) => `<tr>${cells.map((c) => (typeof c === "string" && c.startsWith("<td") ? c : `<td>${c ?? ""}</td>`)).join("")}</tr>`;
  const N = (v) => `<td class="n">${v || v === 0 ? v : "-"}</td>`;
  const options = (list, chosen) => list.map(([v, l]) => `<option value="${esc(v)}"${String(v) === String(chosen) ? " selected" : ""}>${esc(l)}</option>`).join("");
  const plain = (rows, head) => table(head, rows.map((r) => row(r.map(esc))));
  const link = (url, label) => `<a href="${esc(url)}" target="_blank" rel="noopener">${esc(label)}</a>`;
  const list = (items) => `<ul>${items.map((i) => `<li>${esc(i)}</li>`).join("")}</ul>`;
  const section = (title, body) => `<section><h2>${title}</h2>${body}</section>`;

  /** Copy each column heading into its cells; narrow screens stack the cells and show it there. */
  const labelCells = () => $$(".wide-wrap table", main).forEach((t) => {
    const heads = $$("thead th", t).map((h) => h.textContent);
    $$("tbody tr", t).forEach((tr) => [...tr.cells].forEach((c, i) => (c.dataset.h = heads[i] || "")));
  });

  const GEM = { Fire: "ruby", Cold: "sapphire", Lightning: "topaz", Poison: "emerald", Magic: "amethyst", Physical: "skull" };
  const immune = (types) => types.map((t) => `<span class="imm ${t}">${icon(`gem-${GEM[t]}_perfect`)} ${t}</span>`).join(" ");

  // ---- item tooltips ---------------------------------------------------------
  const setBonus = (b) => b.map(([when, lines]) => `<div><span class="dim">${esc(when)}:</span> <span class="set">${esc(lines.join(", "))}</span></div>`).join("");
  const itemTip = (i, color, foot = "") => `<h3 class="${color}">${esc(i.name)}</h3><div class="base ${color}">${esc(i.base)}</div><div class="req">Required Level: ${i.level}</div>${stats(i.stats)}${i.partial?.length ? `<div class="bonus">${setBonus(i.partial)}</div>` : ""}${i.source ? `<div class="bonus dim">From: ${esc(i.source)}</div>` : ""}<footer>${foot}<span>qlvl ${i.qlvl}</span>${i.tc ? `<span>TC ${i.tc}</span>` : ""}${tag(i.tag)}</footer>`;
  const wordTip = (r, lack = [], foot = "") => `<h3 class="name runeword">${esc(r.name)}</h3><div class="base dim bases">${r.runes.length} sockets: <a href="#bases/${r.types.join("+")}:${r.runes.length}">${esc(r.on.join(", "))}</a></div><div class="stones">${r.runes.map((x) => rune(x, lack.includes(x), true)).join("")}</div><div class="req">Required Level: ${r.level}</div>${r.variants.map((v) => (r.variants.length > 1 ? `<div class="on">${esc(v.on)}</div>` : "") + stats(v.stats)).join("")}<footer>${foot}${r.rotw ? '<span class="tag">New in RotW</span>' : ""}${tag(r.tag)}</footer>`;
  const runeTip = (r) => `<h3 class="rune">${r.name} Rune</h3><div class="req">Required Level: ${r.level}</div>${[["Weapon", r.weapon], ["Armor and helm", r.helm], ["Shield", r.shield]].map(([l, t]) => `<div class="on">${l}</div>${stats(t)}`).join("")}`;
  const TIPS = new Map([
    ...D2.uniques.map((u) => ["u:" + u.name, () => itemTip(u, "unique")]), ...D2.sets.flatMap((s) => s.items.map((i) => ["s:" + i.name, () => itemTip(i, "set")])),
    ...D2.runewords.map((r) => ["w:" + r.name, () => wordTip(r)]), ...D2.runes.map((r) => ["r:" + r.name, () => runeTip(r)]),
  ]);
  const hint = (id, color, label) => `<span class="${color}" data-tip="${esc(id)}" tabindex="0">${esc(label)}</span>`;
  const tipBox = $("#tip");
  const showTip = (el) => {
    const make = TIPS.get(el.dataset.tip);
    if (!make) return;
    tipBox.innerHTML = make();
    tipBox.hidden = false;
    const at = el.getBoundingClientRect(), box = tipBox.getBoundingClientRect(), gap = 10;
    const right = at.right + gap + box.width < innerWidth;
    const left = right ? at.right + gap : at.left - gap - box.width;
    tipBox.style.left = Math.max(8, Math.min(left < 8 ? at.left : left, innerWidth - box.width - 8)) + "px";
    const below = !right && left < 8 ? at.bottom + gap : at.top - 20;
    tipBox.style.top = Math.max(8, Math.min(below, innerHeight - box.height - 8)) + "px";
  };
  const hideTip = () => { tipBox.hidden = true; };
  for (const [on, off] of [["mouseover", "mouseout"], ["focusin", "focusout"]]) {
    document.addEventListener(on, (e) => { const el = e.target.closest?.("[data-tip]"); if (el) showTip(el); });
    document.addEventListener(off, (e) => { if (e.target.closest?.("[data-tip]")) hideTip(); });
  }
  addEventListener("scroll", hideTip, { passive: true });

  /** Cards or table, remembered for all item lists. */
  const viewSwitch = () => `<span class="seg" role="group" aria-label="View">${[["cards", "Cards"], ["table", "Table"]].map(([v, l]) => `<button type="button" data-view="${v}" aria-pressed="${(state.view || "cards") === v}">${l}</button>`).join("")}</span>`;
  const cards = () => state.view !== "table";
  const onView = (update) => $(".seg", main).addEventListener("click", (e) => {
    const v = e.target.dataset.view; if (!v) return;
    state.view = v; save(); $$(".seg button", main).forEach((b) => b.setAttribute("aria-pressed", b.dataset.view === v)); update();
  });

  /** A filtered list page. draw() returns [html, count]; the filters keep focus because only the list is redrawn. */
  function filtered(filters, draw, query) {
    $(".bar", main).insertAdjacentHTML("afterbegin", filters);
    const text = $("[name=q]", main);
    if (text && query) text.value = query;
    const update = () => {
      const f = Object.fromEntries($$(".bar [name]", main).map((e) => [e.name, e.type === "checkbox" ? e.checked : e.value]));
      f.q = (f.q || "").trim().toLowerCase();
      const [html, count] = draw(f);
      $("#list").innerHTML = count === 0 ? '<p>Nothing matches these filters. Clear the text or pick "All".</p>' : html;
      labelCells();
      $(".bar output", main).textContent = `${count} shown`;
    };
    $(".bar", main).addEventListener("input", update);
    update();
    return update;
  }
  const shell = (title, intro = "") => { main.innerHTML = `<h1>${title}</h1>${intro}<div class="bar"><output></output></div><div id="list"></div>`; };
  const Q = '<input name="q" type="search" placeholder="Filter by name or stat" aria-label="Filter">';
  const has = (q, ...texts) => !q || texts.join(" ").toLowerCase().includes(q);

  /** Filters also match stats, so put items whose own name matches ahead of the rest. */
  const nameFirst = (rows, q) => {
    if (!q) return rows;
    const rank = (r) => { const n = r.name.toLowerCase(); return n === q ? 0 : n.includes(q) ? 1 : 2; };
    return rows.map((r, i) => [rank(r), i, r]).sort((a, b) => a[0] - b[0] || a[1] - b[1]).map((x) => x[2]);
  };

  // ---- breakpoints --------------------------------------------------------------
  const reached = (points, value) => points.filter(([v]) => v <= value).length - 1;
  function breakpointTable(kind, value, only) {
    const t = D2.breakpoints[kind];
    const rows = t.rows.filter((r) => !only || r.cls === only || r.cls === "merc");
    const width = Math.max(...rows.map((r) => r.points.length));
    return `<div class="scroll"><table><thead><tr><th>Class</th><th class="n" colspan="${width}" style="text-align:left">% needed, with frames below</th></tr></thead><tbody>${rows.map((r) => {
      const at = value === "" ? -1 : reached(r.points, Number(value));
      return `<tr><td class="nw">${esc(r.label)}</td>${r.points.map(([v, f], i) => `<td class="n${i === at ? " hit" : ""}">${v}<br><span class="dim">${f}f</span></td>`).join("")}${"<td></td>".repeat(width - r.points.length)}</tr>`;
    }).join("")}</tbody></table></div>${t.note ? `<p class="dim">${t.note}</p>` : ""}`;
  }

  // ---- pages -------------------------------------------------------------------
  const pages = {};

  pages.quick = () => {
    const f = D2.farming;
    const pick = () => {
      const c = state.inputs.cls ||= "ama";
      $$(".classes button").forEach((b) => b.setAttribute("aria-pressed", b.dataset.cls === c));
      $("#rails").innerHTML = ["fcr", "fhr", "fbr"].map((k) => `<div><h3>${D2.breakpoints[k].title}</h3>${D2.breakpoints[k].rows.filter((r) => r.cls === c).map((r) => `<div class="rail"><div>${esc(r.label)}</div><div class="steps">${r.points.map(([v, frames], i, all) => `<span style="--heat:${Math.round((100 * i) / Math.max(1, all.length - 1))}%">${v}<small>${frames} fr</small></span>`).join("")}</div></div>`).join("")}</div>`).join("");
    };
    main.innerHTML = `<h1>Quick reference</h1>
      <p>Reign of the Warlock, patch ${D2.season.patch}, Ladder Season ${D2.season.ladder}. <a href="#news">What changed</a></p>
      <h2>Your breakpoints</h2><div class="classes" role="group" aria-label="Class">${Object.entries(D2.classNames).map(([c, n]) => `<button data-cls="${c}">${n}</button>`).join("")}</div>
      <div class="rails" id="rails"></div><p class="dim">Percent needed, with frames (fr) below. 25 frames are one second. <a href="#breakpoints">Mercenaries and your own values</a></p>
      <h2>Runes</h2><div class="ribbon">${D2.runes.map((r) => `<span data-tip="r:${r.name}" tabindex="0">${icon("rune-" + r.name.toLowerCase())}${r.name}</span>`).join("")}</div>
      <div class="cols">
      ${section("Rune upgrades", table(["Combine", "Get"], D2.runes.filter((r) => r.up).map((r) => row([`${r.up.count} ${rune(r.name)}${r.up.gem ? " + " + esc(r.up.gem) : ""}`, rune(r.up.to)]))))}
      ${section("Keys and organs", plain(f.pandemonium.keys, ["Kill", "In", "Get"]) + plain(f.pandemonium.organs, ["Portal", "Boss", "Get"]))}
      ${section("Hellforge runes", plain(f.hellforge, ["Difficulty", "Range"]))}
      ${section("Countess, best rune", plain([["Normal", "Ral"], ["Nightmare", "Io"], ["Hell", "Ist"]], ["Difficulty", "Rune"]))}
      ${section("Tal Rasha tomb symbols", "<p>Left to right: circle, crescent, square, star, chevrons, triangle, two circles. The quest log shows yours.</p>")}
      ${section("Offline /players", "<p>1 for quests and the Countess, 3 for Magic Find, 8 for experience.</p>")}
      ${section("Best places to level", plain(D2.leveling.power, ["Level", "Where"]))}
      </div>`;
    $(".classes").addEventListener("click", (e) => { const c = e.target.dataset.cls; if (c) { state.inputs.cls = c; save(); pick(); } });
    pick();
  };

  // -- runes and runewords
  const owned = (name) => state.runes[name] || 0;
  const needs = (rw) => rw.runes.reduce((m, r) => ((m[r] = (m[r] || 0) + 1), m), {});
  const missing = (rw) => Object.entries(needs(rw)).filter(([r, n]) => owned(r) < n).map(([r, n]) => [r, n - owned(r)]);

  pages.runes = () => {
    main.innerHTML = `<h1>Runes</h1><p>Click a rune to add one you own. <a href="#runewords">Runewords</a> then shows what you can make. Counts stay in this browser.</p>
      <div class="bar"><button id="none">Clear all</button><button id="all">Own every rune</button></div><div class="runes"></div>
      <h2>Runes in sockets</h2><div id="list"></div>`;
    const grid = $(".runes");
    const draw = () => {
      grid.innerHTML = D2.runes.map((r) => `<div class="${owned(r.name) ? "have" : ""}"><button class="add" data-tip="r:${r.name}" data-rune="${r.name}" data-by="1" aria-label="Add ${r.name}, ${owned(r.name)} owned">${icon("rune-" + r.name.toLowerCase())}${r.name}</button><button data-rune="${r.name}" data-by="-1" class="less" aria-label="Remove ${r.name}"${owned(r.name) ? "" : " disabled"}>-</button><span class="count">${owned(r.name)}</span></div>`).join("");
    };
    grid.addEventListener("click", (e) => {
      const b = e.target.closest("button"); if (!b) return;
      state.runes[b.dataset.rune] = Math.max(0, owned(b.dataset.rune) + Number(b.dataset.by)); save(); draw();
      $(`button[data-rune="${b.dataset.rune}"][data-by="${b.dataset.by}"]:not(:disabled)`, grid)?.focus();
    });
    $("#none").onclick = () => { state.runes = {}; save(); draw(); };
    $("#all").onclick = () => { D2.runes.forEach((r) => (state.runes[r.name] = Math.max(6, owned(r.name)))); save(); draw(); };
    draw();
    $("#list").innerHTML = table(["Rune", "Level", "Weapon", "Armor and helm", "Shield", "Countess", "Chests from", "Upgrade"], D2.runes.map((r, i) => row([
      `<td class="nw">${rune(r.name)} <span class="dim">${i + 1}</span></td>`, N(r.level), ...["weapon", "helm", "shield"].map((s) => r[s].map(colorDamage).join("<br>")),
      r.countess || "-", `<td class="nw">${r.chest || "-"}</td>`, r.up ? `<td class="nw">${r.up.count}x${r.up.gem ? " + " + esc(r.up.gem) : ""} = ${r.up.to}</td>` : "-",
    ])), true);
  };

  pages.runewords = (query) => {
    shell("Runewords", '<p>Runes go in this exact order, into a normal or superior base with exactly that many sockets. Values include the runes. The star adds a runeword to your shopping list.</p><div id="manifest"></div>');
    const types = [...new Set(D2.runewords.flatMap((r) => r.on))].sort();
    let sort = "name";
    const by = { name: (a, b) => a.name.localeCompare(b.name), level: (a, b) => a.level - b.level, sockets: (a, b) => a.runes.length - b.runes.length || a.level - b.level };
    const manifest = () => {
      const want = {};
      D2.runewords.filter((r) => state.favorites.includes(r.name)).forEach((r) => Object.entries(needs(r)).forEach(([k, n]) => (want[k] = (want[k] || 0) + n)));
      const left = D2.runes.filter((r) => want[r.name] > owned(r.name));
      $("#manifest").innerHTML = Object.keys(want).length ? `<p><b>Still needed for starred runewords:</b> ${left.length ? left.map((r) => `${want[r.name] - owned(r.name)}x ${rune(r.name)}`).join(" ") : "nothing, you own every rune."}</p>` : "";
    };
    const update = filtered(`${Q}<label>Base <select name="on"><option value="">All</option>${options(types.map((t) => [t, t]))}</select></label><label>Sockets <select name="n"><option value="">All</option>${options([2, 3, 4, 5, 6].map((n) => [n, n]))}</select></label><label>Max level <input name="max" type="number" min="1" max="99"></label><label><input name="can" type="checkbox"> Can make</label><label><input name="fav" type="checkbox"> Starred</label><label><input name="top" type="checkbox"> Popular</label><label><input name="rotw" type="checkbox"> New in RotW</label><label>Sort <select name="sort">${options([["name", "Name"], ["level", "Level"], ["sockets", "Sockets"]])}</select></label>${viewSwitch()}`, (f) => {
      sort = f.sort;
      const rows = nameFirst(D2.runewords.filter((r) => has(f.q, r.name, r.runes.join(" "), r.runes.join(""), ...r.variants.flatMap((v) => v.stats)) && (!f.on || r.on.includes(f.on)) && (!f.n || r.runes.length === Number(f.n)) && (!f.max || r.level <= Number(f.max)) && (!f.can || !missing(r).length) && (!f.fav || state.favorites.includes(r.name)) && (!f.top || r.top) && (!f.rotw || r.rotw)).sort(by[sort]), f.q);
      const th = (k, label) => `<th${sort === k ? ' aria-sort="ascending"' : ""}><button data-sort="${k}">${label}</button></th>`;
      const star = (r) => { const on = state.favorites.includes(r.name); return `<button data-fav="${esc(r.name)}" aria-pressed="${on}" aria-label="Star ${esc(r.name)}">${on ? "Starred" : "Star"}</button>`; };
      const lacks = (r) => (Object.values(state.runes).some(Boolean) ? missing(r).map((m) => m[0]) : []);
      if (cards()) return [`<div class="tips">${rows.map((r) => `<article class="tip">${wordTip(r, lacks(r), star(r))}</article>`).join("")}</div>`, rows.length];
      return [table(["<th></th>", th("name", "Runeword"), th("sockets", "Runes"), th("level", "Level"), "Stats"], rows.map((r) => {
        const lack = lacks(r);
        return row([star(r),
          `<span class="name runeword">${esc(r.name)}</span>${tag(r.tag)}${r.rotw ? ' <span class="tag">RotW</span>' : ""}<br><span class="dim">${r.runes.length} sockets: <a href="#bases/${r.types.join("+")}:${r.runes.length}">${esc(r.on.join(", "))}</a></span>`,
          r.runes.map((x) => rune(x, lack.includes(x))).join(" "), N(r.level),
          r.variants.map((v) => (r.variants.length > 1 ? `<b>${esc(v.on)}</b>` : "") + stats(v.stats)).join("")]);
      }), true), rows.length];
    }, query);
    manifest();
    onView(update);
    $("#list").addEventListener("click", (e) => {
      const b = e.target.closest("button"); if (!b) return;
      if (b.dataset.sort) $("[name=sort]").value = b.dataset.sort; else toggle(state.favorites, b.dataset.fav);
      update(); manifest();
    });
  };

  // -- items
  const found = (id) => `<input type="checkbox" data-found="${esc(id)}" aria-label="Found ${esc(id)}"${state.found.includes(id) ? " checked" : ""}>`;
  main.addEventListener("change", (e) => { if (e.target.dataset.found) { toggle(state.found, e.target.dataset.found); e.target.closest(".tip")?.classList.toggle("got", e.target.checked); progress(); } });
  const GROUPS = { Uniques: () => D2.uniques.map((u) => u.name), "Set items": () => D2.sets.flatMap((s) => s.items.map((i) => i.name)), Runewords: () => D2.runewords.map((r) => r.name + " (runeword)"), Runes: () => D2.runes.map((r) => r.name + " rune"),
    "Quest and event items": () => ["Key of Terror", "Key of Hate", "Key of Destruction", "Diablo's Horn", "Baal's Eye", "Mephisto's Brain", "Token of Absolution", ...D2.farming.essences.map((e) => e[1]), ...D2.farming.statues.map((e) => e[1]), ...D2.farming.shards.map((e) => e[0])] };
  const progress = () => { const el = $("#progress"); if (el) el.innerHTML = plain(Object.entries(GROUPS).map(([g, ids]) => { const all = ids(), n = all.filter((i) => state.found.includes(i)).length; return [g, `${n} of ${all.length}`, `${Math.floor((100 * n) / all.length)}%`]; }), ["Group", "Found", ""]); };

  const itemRow = (i, color, extra = "") => row([found(i.name), `<span class="name ${color}">${esc(i.name)}</span>${tag(i.tag)}<br><span class="dim">${esc(i.base)}</span>${i.source ? `<br><span class="dim">From: ${esc(i.source)}</span>` : ""}`, N(i.level), N(i.qlvl), N(i.tc), stats(i.stats) + extra]);
  const itemCard = (i, color) => `<article class="tip${state.found.includes(i.name) ? " got" : ""}">${itemTip(i, color, `<label>${found(i.name)} Found</label>`)}</article>`;
  const ITEM_HEAD = ["Found", "Item", "Level", "qlvl", "TC", "Stats"];

  pages.uniques = (query) => {
    shell("Unique items", "<p>An item drops only from monsters whose level is at least its qlvl. <b>3.4 ladder/offline</b> marks stats that online non-ladder does not have yet.</p>");
    const kinds = [...new Set(D2.uniques.map((u) => u.kind))].sort();
    const update = filtered(`${Q}<label>Type <select name="kind"><option value="">All</option>${options(kinds.map((k) => [k, k]))}</select></label><label>Base <select name="tier"><option value="">All</option>${options(TIER.map((t, i) => [i, t]))}</select></label><label>Max level <input name="max" type="number" min="1" max="99"></label><label><input name="miss" type="checkbox"> Not found yet</label><label><input name="now" type="checkbox"> Changed in 3.4</label>${viewSwitch()}`, (f) => {
      const rows = nameFirst(D2.uniques.filter((u) => has(f.q, u.name, u.base, ...u.stats) && (!f.kind || u.kind === f.kind) && (f.tier === "" || u.tier === Number(f.tier)) && (!f.max || u.level <= Number(f.max)) && (!f.miss || !state.found.includes(u.name)) && (!f.now || u.tag)), f.q);
      return [cards() ? `<div class="tips">${rows.map((u) => itemCard(u, "unique")).join("")}</div>` : table(ITEM_HEAD, rows.map((u) => itemRow(u, "unique")), true), rows.length];
    }, query);
    onView(update);
  };

  pages.sets = (query) => {
    shell("Set items");
    const update = filtered(`${Q}<label><input name="miss" type="checkbox"> Not complete yet</label>${viewSwitch()}`, (f) => {
      const sets = nameFirst(D2.sets.filter((s) => has(f.q, s.name, ...s.full, ...s.items.flatMap((i) => [i.name, i.base, ...i.stats])) && (!f.miss || s.items.some((i) => !state.found.includes(i.name)))), f.q);
      return [sets.map((s) => `<h2 class="set">${esc(s.name)}${s.cls ? ` <span class="tag">${cls(s.cls)}</span>` : ""}</h2><div class="setplate">${setBonus([...s.partial, ["Full set", s.full]])}</div>${cards() ? `<div class="tips">${s.items.map((i) => itemCard(i, "set")).join("")}</div>` : table(ITEM_HEAD, s.items.map((i) => itemRow(i, "set", setBonus(i.partial))), true)}`).join(""), sets.length];
    }, query);
    onView(update);
  };

  pages.bases = (query) => {
    shell("Base items", "<p>Larzuk gives a white base its maximum sockets for its item level; the cube rolls 1 to 6, capped at that maximum. Speed is WSM, where lower is faster. Armor weight slows running and stamina.</p>");
    const [wanted, sockets] = (query || "").includes(":") ? query.split(":") : ["", ""];
    const codes = wanted ? wanted.split("+") : null;
    const kinds = [...new Set(D2.bases.map((b) => b.kind))].sort();
    let active = codes;
    if (active) $(".bar").insertAdjacentHTML("beforebegin", `<p id="only">Showing bases for one runeword. <button>Show all bases</button></p>`);
    const update = filtered(`${Q}<label>Type <select name="kind"><option value="">All</option>${options(kinds.map((k) => [k, k]))}</select></label><label>Tier <select name="tier"><option value="">All</option>${options(TIER.map((t, i) => [i, t]))}</select></label><label>Can have sockets <select name="n"><option value="">Any</option>${options([1, 2, 3, 4, 5, 6].map((n) => [n, n]), sockets)}</select></label>`, (f) => {
      const rows = nameFirst(D2.bases.filter((b) => has(f.q, b.name, b.kind) && (!f.kind || b.kind === f.kind) && (f.tier === "" || b.tier === Number(f.tier)) && (!f.n || b.sockets[2] >= Number(f.n)) && (!active || active.some((c) => b.is.includes(c)))), f.q);
      const damage = (b) => (b.def ? `${b.def.join("-")} defense${b.block ? `, ${b.block}% block` : ""}` : [["", b.one], ["2H ", b.two], ["throw ", b.throw]].filter((d) => d[1]).map(([l, d]) => l + d.join("-")).join(", "));
      const speed = (b) => (b.slot === "weapons" ? b.wsm : { 0: "light", 5: "medium", 10: "heavy" }[b.weight] || "-");
      return [table(["Base", "Type", "Tier", "qlvl", "TC", "Level", "Str", "Dex", "Damage or defense", "Speed or weight", "Sockets by ilvl 1-25 / 26-40 / 41+"], rows.map((b) => row([`<td class="nw name">${esc(b.name)}</td>`, `<td class="nw">${esc(b.kind)}${b.cls ? ` <span class="tag">${cls(b.cls)}</span>` : ""}</td>`, TIER[b.tier], N(b.qlvl), N(b.tc), N(b.level), N(b.str), N(b.dex), `<td class="nw">${damage(b)}</td>`, N(speed(b)), N(b.sockets.join(" / "))])), true), rows.length];
    }, codes ? "" : query);
    $("#only button")?.addEventListener("click", () => { active = null; $("[name=n]").value = ""; $("#only").remove(); update(); });
  };

  pages.identify = (query) => {
    shell("Identify by base", "<p>The base name of an unidentified item tells you what it can be. A gold Shako is Harlequin Crest. Check this before you trade for an unidentified item.</p>");
    const names = {};
    D2.uniques.forEach((u) => ((names[u.code] ||= { u: [], s: [] }).u.push(u.name)));
    D2.sets.forEach((s) => s.items.forEach((i) => (names[i.code] ||= { u: [], s: [] }).s.push(i.name)));
    const families = Object.values(D2.bases.reduce((m, b) => (((m[b.family] ||= [])[b.tier] = b), m), {}));
    const kinds = [...new Set(families.map((f) => f.find(Boolean).kind))].sort();
    filtered(`${Q}<label>Type <select name="kind"><option value="">All</option>${options(kinds.map((k) => [k, k]))}</select></label>`, (f) => {
      const cell = (b) => (b ? `<b>${esc(b.name)}</b>${(names[b.code]?.s || []).map((n) => `<br>${hint("s:" + n, "set", n)}`).join("")}${(names[b.code]?.u || []).map((n) => `<br>${hint("u:" + n, "unique", n)}`).join("")}` : "");
      const rows = families.filter((fam) => { const list = fam.filter(Boolean); return (!f.kind || list[0].kind === f.kind) && has(f.q, ...list.flatMap((b) => [b.name, ...(names[b.code]?.s || []), ...(names[b.code]?.u || [])])); });
      return [table(["Type", ...TIER], rows.map((fam) => row([esc(fam.find(Boolean).kind), ...[0, 1, 2].map((i) => cell(fam[i]))])), true), rows.length];
    }, query);
  };

  pages.gems = () => {
    main.innerHTML = `<h1>Gems</h1>${D2.gems.map((g) => section(g.name, table(["Quality", "Level", "Weapon", "Armor and helm", "Shield"], g.tiers.map((t) => row([`<td class="nw">${icon(`gem-${g.name.toLowerCase()}_${t.tier === "Standard" ? "normal" : t.tier.toLowerCase()}`)} ${t.tier}</td>`, N(t.level), ...["weapon", "helm", "shield"].map((s) => t[s].map(colorDamage).join("<br>"))])), true))).join("")}`;
  };

  pages.cube = (query) => {
    shell("Horadric Cube recipes", "<p>Every recipe that is switched on in the current game data.</p>");
    const groups = [...new Set(D2.cube.map((c) => c.group))].sort();
    filtered(`${Q}<label>Group <select name="g"><option value="">All</option>${options(groups.map((g) => [g, g]))}</select></label>`, (f) => {
      const rows = D2.cube.filter((c) => has(f.q, c.in, c.out, c.group, ...c.mods) && (!f.g || c.group === f.g));
      const by = groups.filter((g) => rows.some((r) => r.group === g));
      const note = (g) => (g.startsWith("Crafting") ? '<p class="dim">Works with the exceptional and elite versions of the base too. Crafted item level = half your level + half the item\'s level. Affixes at item level 1-30: 1 to 4; 31-50: 2 to 4; 51-70: 3 or 4; 71+: always 4.</p>' : "");
      return [by.map((g) => `<h2>${esc(g)}</h2>${note(g)}${table(["Put in", "Get", "Adds"], rows.filter((r) => r.group === g).map((r) => row([esc(r.in), `<b>${esc(r.out)}</b>${r.note ? ` <span class="tag">${r.note}</span>` : ""}`, r.mods.map(esc).join("<br>")])), true)}`).join(""), rows.length];
    }, query);
  };

  pages.grail = () => {
    main.innerHTML = `<h1>Holy Grail</h1><p>Tick what you have found. Uniques and set items share their ticks with their own pages. The game keeps its own log in the Chronicle.</p><div id="progress"></div>
      ${Object.entries(GROUPS).map(([g, ids]) => `<details${g.startsWith("Quest") ? " open" : ""}><summary><h2 style="display:inline-block">${g}</h2></summary><div class="cols">${ids().map((i) => `<label>${found(i)} ${esc(i)}</label>`).join("")}</div></details>`).join("")}`;
    progress();
  };

  // -- character
  pages.breakpoints = () => {
    const s = (state.inputs.bp ||= { cls: "", fcr: "", fhr: "", fbr: "" });
    main.innerHTML = `<h1>Breakpoints</h1><p>25 frames are one second. Only the listed values make you faster. Enter your own to mark where you stand.</p>
      <div class="bar"><label>Class <select name="cls"><option value="">All</option>${options(Object.entries(D2.classNames), s.cls)}</select></label>${["fcr", "fhr", "fbr"].map((k) => `<label>Your ${k.toUpperCase()} <input name="${k}" type="number" min="0" max="1000" value="${esc(s[k])}"></label>`).join("")}</div><div id="list"></div>`;
    const draw = () => { $$(".bar [name]").forEach((e) => (s[e.name] = e.value)); save(); $("#list").innerHTML = ["fcr", "fhr", "fbr"].map((k) => `<h2>${D2.breakpoints[k].title}</h2>${breakpointTable(k, s[k], s.cls)}`).join(""); };
    $(".bar").addEventListener("input", draw); draw();
  };

  const WEAPONS = D2.bases.filter((b) => b.slot === "weapons").map((b) => ({ name: b.name, wsm: b.wsm, wc: b.type === "swor" && b.wc2 === "2hs" ? "2hs" : b.wc, type: b.is.includes("jave") ? "jave" : b.is.includes("spea") ? "spea" : b.type, kind: b.kind, cls: b.cls, thrown: Boolean(b.throw) })).sort((a, b) => a.name.localeCompare(b.name));
  const MERCS = { a1: "Act 1 Rogue", a2: "Act 2 Guard", a5b: "Act 5 Barbarian (Bash)", a5f: "Act 5 Barbarian (Frenzy)" };
  pages.ias = () => {
    const s = (state.inputs.ias ||= {});
    const defaults = { cls: "pal", form: "human", skill: "Zeal", weapon: "Phase Blade", offhand: "", gearIAS: 0, weaponIAS: 0, offhandIAS: 0, vary: "gearIAS" };
    for (const k in defaults) s[k] ??= defaults[k];
    const LEVELS = [["fanaticism", "Fanaticism"], ["burst", "Burst of Speed"], ["werewolf", "Werewolf"], ["maul", "Maul"], ["frenzy", "Frenzy"], ["purge", "Hex: Purge"], ["cleave", "Cleave"], ["mirrored", "Mirrored Blades"], ["holyFreeze", "Enemy Holy Freeze"]];
    const FLAGS = [["markOfBear", "Mark of the Bear"], ["decrepify", "Decrepify"], ["chilled", "Chilled"], ["lethargy", "Sigil: Lethargy (PvP)"], ["oneHanded", "Two-handed sword in one hand"]];
    main.innerHTML = `<h1>Attack speed calculator</h1><p>Pick a setup to see every breakpoint. The marked row is where you are now.</p><div class="form" id="ias"></div><div id="list"></div>
      <h2>How it works</h2><p>Item IAS has diminishing returns: EIAS = 120 x IAS / (120 + IAS). Skills and slows count in full, and WSM is subtracted. The sum is capped at +75, or +150 in wereform.</p>
      <p>Shared stats: Frenzy, Double Swing, Double Throw and Dragon Claw average the speed and IAS of both weapons. Whirlwind hits on frames 4 and 8, then at the speed shown.</p>
      <p class="dim">Tested against Warren1001's calculator (v1.2.6). A Warlock's one-handed use of a two-handed weapon has no separate published timing, so it uses the two-handed animation.</p>`;
    const form = $("#ias");
    const applies = (k) => ({ werewolf: s.form === "wolf", maul: s.form === "bear" && s.cls === "dru", frenzy: ["bar", "a5f"].includes(s.cls), purge: s.cls === "war", cleave: s.skill === "Cleave", mirrored: s.skill === "Mirrored Blades", markOfBear: IAS.isPlayer(s.cls), oneHanded: s.cls === "bar" && WEAPONS.find((w) => w.name === s.weapon)?.wc === "2hs" })[k] ?? true;
    const pick = (list, value) => (list.includes(value) ? value : list[0]);
    const byKind = (list, chosen) => [...new Set(list.map((w) => w.kind))].sort().map((k) => `<optgroup label="${esc(k)}">${options(list.filter((w) => w.kind === k).map((w) => [w.name, `${w.name} [${w.wsm}]`]), chosen)}</optgroup>`).join("");
    const draw = () => {
      s.form = pick(IAS.formsFor(s.cls), s.form);
      const skills = IAS.skillsFor(s.cls, s.form); s.skill = pick(skills, s.skill);
      const mains = WEAPONS.filter((w) => IAS.canUse(s.cls, s.skill, w));
      const bare = IAS.isPlayer(s.cls) && IAS.canUse(s.cls, s.skill, IAS.UNARMED);
      s.weapon = pick([...(bare ? ["Unarmed"] : []), ...mains.map((w) => w.name)], s.weapon);
      const weapon = WEAPONS.find((w) => w.name === s.weapon) || IAS.UNARMED;
      const dual = IAS.allowsOffhand(s.cls, s.skill, s.form, weapon);
      const offs = dual ? WEAPONS.filter((w) => (s.cls === "a5f" ? IAS.canUse("a5f", s.skill, w) : IAS.canUse(s.cls, s.skill, w, true))) : [];
      const must = IAS.needsOffhand(s.skill);
      s.offhand = dual ? pick([...(must ? [] : [""]), ...offs.map((w) => w.name)], s.offhand) : "";
      const offhand = offs.find((w) => w.name === s.offhand) || null;
      const varies = Object.entries(IAS.VARIABLES).filter(([k]) => (k === "offhandIAS" ? offhand : applies(k))); s.vary = pick(varies.map((v) => v[0]), s.vary);
      const select = (name, label, opts) => `<label>${label}<select name="${name}">${opts}</select></label>`;
      const number = (name, label, max) => `<label>${label}<input type="number" name="${name}" min="0" max="${max}" value="${Number(s[name]) || 0}"></label>`;
      const focus = document.activeElement?.name;
      form.innerHTML = select("cls", "Character", options([...Object.entries(D2.classNames), ...Object.entries(MERCS)], s.cls)) + (IAS.isPlayer(s.cls) ? select("form", "Form", options(IAS.formsFor(s.cls).map((f) => [f, { human: "Human", bear: "Werebear", wolf: "Werewolf" }[f]]), s.form)) : "") + select("skill", "Skill", options(skills.map((k) => [k, k]), s.skill)) +
        select("weapon", "Weapon [WSM]", (bare ? options([["Unarmed", "Unarmed"]], s.weapon) : "") + byKind(mains, s.weapon)) + (dual ? select("offhand", "Off hand [WSM]", (must ? "" : options([["", "None"]], s.offhand)) + byKind(offs, s.offhand)) : "") +
        number("gearIAS", "IAS on gear", 400) + number("weaponIAS", "IAS on weapon", 120) + (offhand ? number("offhandIAS", "IAS on off hand", 120) : "") +
        LEVELS.filter(([k]) => applies(k)).map(([k, l]) => number(k, `${l} level`, 60)).join("") + number("slow", "Slowed by %", 50) + select("vary", "Table shows", options(varies.map(([k, v]) => [k, v.label]), s.vary)) +
        FLAGS.filter(([k]) => applies(k)).map(([k, l]) => `<label class="check"><input type="checkbox" name="${k}"${s[k] ? " checked" : ""}> ${l}</label>`).join("");
      if (focus) $(`[name=${focus}]`, form)?.focus();
      results(weapon, offhand);
    };
    const results = (weapon, offhand) => {
      const buffs = Object.fromEntries([...LEVELS, ...FLAGS, ["slow"]].filter(([k]) => applies(k)).map(([k]) => [k, typeof s[k] === "boolean" ? s[k] : Number(s[k]) || 0]));
      const cfg = { cls: s.cls, form: s.form, skill: s.skill, weapon, offhand, oneHanded: applies("oneHanded") && s.oneHanded, gearIAS: Number(s.gearIAS) || 0, weaponIAS: Number(s.weaponIAS) || 0, offhandIAS: Number(s.offhandIAS) || 0, buffs };
      const now = Number(s[s.vary]) || 0, label = IAS.VARIABLES[s.vary].label;
      $("#list").innerHTML = `<div class="cols">${IAS.tables(cfg, s.vary).map((t) => {
        const at = t.rows.filter((r) => r.value <= now).length - 1, next = t.rows[at + 1];
        return `<section>${t.title ? `<h2>${t.title}</h2>` : ""}<p class="answer">${IAS.format(t.now)} frames, ${IAS.perSecond(t.now).toFixed(2)} hits per second</p><p>${next ? `Next breakpoint at ${next.value} (${label}), ${next.value - now} more.` : "This is the fastest you can reach by this route."}</p>${table([label, "Frames per hit", "Hits per second"], t.rows.map((r, i) => `<tr${i === at ? ' class="hit"' : ""}>${N(r.value)}<td>${IAS.format(r.hits)}</td>${N(IAS.perSecond(r.hits).toFixed(2))}</tr>`))}</section>`;
      }).join("")}</div>`;
      save();
    };
    const read = (e) => { s[e.target.name] = e.target.type === "checkbox" ? e.target.checked : e.target.value; };
    form.addEventListener("change", (e) => { if (e.target.type === "number") return; read(e); draw(); });
    form.addEventListener("input", (e) => { if (e.target.type !== "number") return; read(e); results(WEAPONS.find((w) => w.name === s.weapon) || IAS.UNARMED, WEAPONS.find((w) => w.name === s.offhand) || null); });
    draw();
  };

  // -- item calculators
  const AFFIX_BASES = [...D2.trinkets, ...D2.bases.map((b) => ({ ...b, rare: true, craft: true }))].map((b) => ({ ...b, sockets: b.sockets[2] }));
  const optgroups = (list, chosen, label = (b) => b.name) => [...new Set(list.map((b) => b.kind))].map((k) => `<optgroup label="${esc(k)}">${options(list.filter((b) => b.kind === k).map((b) => [b.code, label(b)]), chosen)}</optgroup>`).join("");
  pages.affixes = () => {
    const s = (state.inputs.affix ||= {});
    const defaults = { code: "amu", quality: "rare", ilvl: 90, clvl: 90, chosen: [], q: "", locked: false };
    for (const k in defaults) s[k] ??= defaults[k];
    main.innerHTML = `<h1>Affix calculator</h1><p>See what a magic, rare or crafted item can roll, and tick what you want to get the odds. If you tick several tiers of one stat, any of them counts.</p>
      <div class="form"></div><div id="odds" aria-live="polite"></div>
      <div class="bar"><input name="q" type="search" placeholder="Filter by name or stat" aria-label="Filter affixes" value="${esc(s.q)}"><label><input name="locked" type="checkbox"${s.locked ? " checked" : ""}> Show affixes this item level cannot roll</label><button id="clear">Clear ticks</button></div><div id="list"></div>
      <p class="dim">One roll = the chance when the game picks one prefix or one suffix. Ethereal, sockets and staff mods are separate rolls. Staff mods: 31% none, 40% one, 20% two, 9% three skills; each is +1 (60%), +2 (30%) or +3 (10%).</p>`;
    const form = $(".form");
    const find = () => AFFIX_BASES.find((b) => b.code === s.code) || AFFIX_BASES[0];
    const inputs = () => {
      const base = find();
      const kinds = [["magic", "Magic"], ...(base.rare ? [["rare", "Rare"]] : []), ...(base.craft ? [["crafted", "Crafted"]] : [])];
      if (!kinds.some((k) => k[0] === s.quality)) s.quality = "magic";
      form.innerHTML = `<label>Base<select name="code">${optgroups(AFFIX_BASES, base.code)}</select></label><label>Quality<select name="quality">${options(kinds, s.quality)}</select></label>
        <label>${s.quality === "crafted" ? "Item level of the ingredient" : "Item level"}<input name="ilvl" type="number" min="1" max="99" value="${esc(s.ilvl)}"></label>${s.quality === "crafted" ? `<label>Your level<input name="clvl" type="number" min="1" max="99" value="${esc(s.clvl)}"></label>` : ""}`;
      draw();
    };
    const draw = () => {
      const base = find(), clamp = (v) => Math.min(99, Math.max(1, Number(v) || 1));
      const ilvl = s.quality === "crafted" ? ITEMS.craftedLevel(clamp(s.clvl), clamp(s.ilvl)) : clamp(s.ilvl);
      const alvl = ITEMS.affixLevel(base, ilvl), q = s.q.trim().toLowerCase();
      const { prefixes, suffixes, automatic } = D2.affixes;
      const usable = (list) => list.filter((a) => ITEMS.fits(a, base, s.quality));
      const open = [...usable(prefixes), ...usable(suffixes)].filter((a) => ITEMS.inRange(a, alvl));
      const picked = open.filter((a) => s.chosen.includes(a.id));
      const block = (title, list) => {
        const all = usable(list), total = all.filter((a) => ITEMS.inRange(a, alvl)).reduce((n, a) => n + ITEMS.weight(a, base), 0);
        const order = [...new Set(all.map((a) => a.group))];
        const rows = all.filter((a) => has(q, a.name, a.text) && (s.locked || ITEMS.inRange(a, alvl))).sort((a, b) => order.indexOf(a.group) - order.indexOf(b.group) || a.level - b.level);
        return `<section><h2>${title} (${rows.length})</h2>${rows.length ? table(["", "Affix", "Needs ilvl", "Level", "One roll"], rows.map((a) => {
          const on = ITEMS.inRange(a, alvl), low = ITEMS.lowestItemLevel(a, base);
          const need = low === null ? "never" : low === 1 ? "any" : low;
          return `<tr${on ? "" : ' class="off"'}><td>${on ? `<input type="checkbox" data-affix="${a.id}" aria-label="Want ${esc(a.text)}"${s.chosen.includes(a.id) ? " checked" : ""}>` : ""}</td><td>${colorDamage(a.text)}<br><span class="magic">${esc(a.name)}</span></td>${N(on || (low !== null && low > ilvl) || low === null ? need : "too high")}${N(a.req)}${N(on ? ((100 * ITEMS.weight(a, base)) / total).toFixed(2) + "%" : "-")}</tr>`;
        })) : "<p>None for this base and filter.</p>"}</section>`;
      };
      const auto = automatic.filter((a) => a.group === base.auto && ITEMS.inRange(a, alvl));
      $("#list").innerHTML = `<div class="cols two">${block("Prefixes", prefixes)}${block("Suffixes", suffixes)}</div>${auto.length ? `<h2>Automatic affix</h2><p>Every ${esc(base.name)} also gets one of these:</p>${list(auto.map((a) => a.text))}` : ""}`;
      const p = picked.length ? ITEMS.chance({ base, quality: s.quality, ilvl, prefixes, suffixes, chosen: new Set(picked.map((a) => a.id)) }) : null;
      const groups = new Map(); picked.forEach((a) => { const g = groups.get(a.group); if (!g || a.req > g.req) groups.set(a.group, a); });
      $("#odds").innerHTML = `<p>${s.quality === "crafted" ? `Crafted item level ${ilvl}. ` : ""}Affix level ${alvl}.${ilvl < base.qlvl ? ` This base counts as item level ${base.qlvl} at least.` : ""}</p>` + (p === null ? "<p>Tick one or more affixes for the odds.</p>" : p === 0 ? '<p class="answer">These cannot be on one item.</p><p>An item holds at most one affix from each stat group, three prefixes and three suffixes (one of each if magic).</p>' : `<p class="answer">1 in ${num(Math.round(1 / p) || 1)}${p < 0.0001 ? "" : ` (${(100 * p).toPrecision(3)}%)`}</p><p>For each ${s.quality} ${esc(base.name)} of this item level. Required level ${ITEMS.requiredLevel(base, s.quality, [...groups.values()])} with only these affixes. Wanted: ${picked.map((a) => esc(a.text)).join("; ")}.</p>`);
      save();
    };
    form.addEventListener("input", (e) => { s[e.target.name] = e.target.value; if (e.target.tagName === "SELECT") { const n = e.target.name; inputs(); $(`[name=${n}]`, form).focus(); } else draw(); });
    $(".bar").addEventListener("input", (e) => { s[e.target.name] = e.target.type === "checkbox" ? e.target.checked : e.target.value; draw(); });
    $("#clear").onclick = () => { s.chosen = []; draw(); };
    $("#list").addEventListener("change", (e) => { const id = e.target.dataset.affix; if (!id) return; toggle(s.chosen, id); draw(); $(`[data-affix="${id}"]`)?.focus(); });
    inputs();
  };

  pages.ring = () => {
    const s = (state.inputs.ring ||= { fcr: 10, ar: 120, str: 15, life: 20, cold: 18, light: 27, skipPoison: false });
    s.rule ??= "guide";
    const { stats: STATS, verdicts, prices } = D2.ring;
    const side = (k) => STATS.filter((x) => x.side === k).map((x) => `<label>${x.label} (max ${x.max})<input name="${x.key}" type="number" min="0" max="200" value="${esc(s[x.key] || "")}"></label>`).join("");
    main.innerHTML = `<h1>Rare ring value</h1><p>Scores a rare ring by the community point system: each wanted stat gives 1 point for a high roll and half a point for a middle roll, up to 6. Enter the numbers as the ring shows them.</p>
      <h2>Suffixes</h2><div class="form pairs">${side("suffix")}</div><h2>Prefixes</h2><div class="form pairs">${side("prefix")}</div>
      <div class="bar"><label>Rule <select name="rule">${options([["guide", "PvP guide: 66% and 33%, no leech"], ["traderie", "Traderie: with leech"]], s.rule)}</select></label><label><input name="skipPoison" type="checkbox"${s.skipPoison ? " checked" : ""}> Do not count Poison Resist (common in PvP)</label><button id="clear">Clear ring</button></div><div id="list" aria-live="polite"></div>
      <h2>Points table</h2><div id="points"></div><p>Everything else, such as leech alone, Maximum Damage, Magic Find or gold, scores nothing but still uses up a prefix or suffix. Good suffixes are the hard part: aim for three, such as Faster Cast Rate, Strength and Life.</p>
      <h2>What rings sold for</h2><p>One trader's minimum prices, posted on the Blizzard forum and dated 9.7.2023. Prices move with the season and with who needs the ring, so check recent trades. PvP rings are worth most, then PvM caster rings, then PvM melee rings.</p>${plain(prices, ["Points", "PvP melee", "PvM with FCR", "PvM melee"])}
      <p class="dim">Points say how well a ring rolled, not whether its stats fit together. A 3-point ring that one build needs can sell for more than a mixed 5-point ring. Sources: ${link("https://us.forums.blizzard.com/en/d2r/t/general-guide-to-ring-valuation/162050", "Blizzard forum guide")}, ${link("https://diablo2.io/forums/rare-ring-guide-ladder-t883855.html", "diablo2.io guide")}, ${link("https://traderie.com/diablo2resurrected/guides/5-point-rings", "Traderie guide")}.</p>`;
    const base = AFFIX_BASES.find((b) => b.code === "rin"), { prefixes, suffixes } = D2.affixes;
    const draw = () => {
      const leech = s.rule === "traderie";
      $("#points").innerHTML = table(["Stat", "Best roll", "1 point", "Half a point"], [...STATS.filter((x) => x.one).map((x) => { const t = ITEMS.ringThresholds(x, s.rule), fixed = x.key === "fcr"; return row([x.label, N(x.max), N(fixed ? x.max : t.one + "+"), N(fixed ? "-" : `${t.half}-${t.one - 1}`)]); }), ...(leech ? [row(["Life and mana leech together", N("8 / 6"), N("6+ and 6"), N("any other pair")])] : [])]);
      const r = ITEMS.ringScore(s, STATS, { rule: s.rule, skipPoison: s.skipPoison });
      const over = r.lines.filter((l) => l.over), crowded = r.prefixes > 3 || r.suffixes > 3;
      let extra = "";
      if (r.lines.length && !over.length && !crowded) {
        const tiers = ITEMS.ringAffixes(r.lines, prefixes, suffixes, base);
        if (tiers.every(Boolean)) {
          const req = Math.max(...tiers.map((t) => t.req));
          const p = ITEMS.chance({ base, quality: "rare", ilvl: 90, prefixes, suffixes, chosen: new Set(tiers.flatMap((t) => t.better)) });
          extra = `<p>Required level ${req} from these stats.${req <= 30 ? " That suits low-level duels (level 30 and under), which can raise the price a lot." : ""} About 1 in ${num(Number((1 / p).toPrecision(2)))} rare rings at item level 90 roll all of these tiers or better.</p>`;
        }
      }
      const has = (k) => r.lines.some((l) => l.key === k), melee = has("ar") || has("ll") || has("min");
      const use = has("fcr") ? (melee ? "It has both cast rate and melee stats, so it suits hybrid builds." : "Cast rate without melee stats: a caster ring.") : melee ? "Melee stats without cast rate: a melee ring." : "";
      $("#list").innerHTML = r.lines.length ? `<p class="answer">${r.total} ${r.total === 1 ? "point" : "points"}: ${verdicts.find(([min]) => r.total >= min)[1]}</p>
        ${over.length ? `<p><b>Check the numbers:</b> a rare ring cannot roll ${over.map((l) => `${l.value} ${esc(l.label.replace(" %", ""))} (max ${l.max})`).join(" or ")}. A crafted ring can, but this system is for rare rings.</p>` : ""}${crowded ? "<p><b>Check the numbers:</b> a rare ring has at most three suffixes and three prefixes.</p>" : ""}
        ${table(["Stat", "Roll", "Of best", "Points"], [...r.lines.map((l) => row([l.label, N(l.value), N(Math.round((100 * l.value) / l.max) + "%"), N(l.one === undefined && leech ? "see leech" : l.points)])), ...(leech && (has("ll") || has("ml")) ? [row(["Leech (needs both life and mana)", "<td></td>", "<td></td>", N(r.leech)])] : [])])}<p>${use}</p>${extra}` : "<p>Enter at least one stat.</p>";
      save();
    };
    main.querySelectorAll(".form, .bar").forEach((f) => f.addEventListener("input", (e) => { s[e.target.name] = e.target.type === "checkbox" ? e.target.checked : e.target.value; draw(); }));
    $("#clear").onclick = () => { STATS.forEach((x) => delete s[x.key]); $$(".form input").forEach((i) => (i.value = "")); draw(); };
    draw();
  };

  const ARMOR = D2.bases.filter((b) => b.def);
  const DEFENDERS = [
    ...D2.uniques.filter((u) => u.def).map((u) => ({ id: "u:" + u.name, label: u.name, kind: "Uniques", code: u.code, def: u.def, tag: u.tag })),
    ...D2.sets.flatMap((s) => s.items.filter((i) => i.def).map((i) => ({ id: "s:" + i.name, label: i.name, kind: "Set items", code: i.code, def: { ...i.def, eth: "never" }, tag: i.tag }))),
    ...D2.runewords.flatMap((r) => r.variants.filter((v) => v.def).map((v) => ({ id: `r:${r.name}:${v.on}`, label: r.variants.length > 1 ? `${r.name} (${v.on})` : r.name, kind: "Runewords", types: v.types, runes: r.runes.length, def: v.def }))),
  ];
  pages.defense = () => {
    const s = (state.inputs.defense ||= {});
    const defaults = { item: "u:Shaftstop", code: "uui", clvl: 90, superior: 0, edLo: 0, edHi: 0, flatLo: 0, flatHi: 0 };
    for (const k in defaults) s[k] ??= defaults[k];
    main.innerHTML = `<h1>Defense calculator</h1><p>Defense range of a unique, set item, runeword or your own armor, with upgraded and ethereal versions.</p><div class="form"></div><div id="list"></div>
      <h2>How it works</h2><p>Found items with an Enhanced Defense roll always have the best base defense plus 1. Upgrading in the cube rolls the new base normally. Ethereal multiplies the base by 1.5 before Enhanced Defense. Flat defense is added last.</p><p class="dim">Dexterity, skills, and set bonuses for wearing several pieces are not included.</p>`;
    const form = $(".form");
    const field = (n, label, max) => `<label>${label}<input name="${n}" type="number" min="0" max="${max}" value="${esc(s[n])}"></label>`;
    const custom = () => s.item === "custom";
    const chosen = () => DEFENDERS.find((d) => d.id === s.item);
    const inputs = () => {
      if (!custom() && !chosen()) s.item = defaults.item;
      const item = chosen();
      let bases = custom() ? ARMOR : item.types ? ARMOR.filter((b) => b.sockets[2] >= item.runes && item.types.some((t) => b.is.includes(t))) : [];
      if (bases.length && !bases.some((b) => b.code === s.code)) s.code = bases.reduce((a, b) => (b.def[1] > a.def[1] ? b : a)).code;
      form.innerHTML = `<label>Item<select name="item">${options([["custom", "Any armor, own values"]], s.item)}${["Uniques", "Set items", "Runewords"].map((k) => `<optgroup label="${k}">${options(DEFENDERS.filter((d) => d.kind === k).map((d) => [d.id, d.label]), s.item)}</optgroup>`).join("")}</select></label>
        ${bases.length ? `<label>Base<select name="code">${optgroups(bases, s.code, (b) => `${b.name} (${b.def.join("-")})`)}</select></label>` : ""}
        ${item?.types ? field("superior", "Superior Enhanced Defense %", 15) : ""}${custom() ? field("edLo", "Enhanced Defense %, low", 500) + field("edHi", "Enhanced Defense %, high", 500) + field("flatLo", "Flat defense, low", 2000) + field("flatHi", "Flat defense, high", 2000) : ""}${item?.def.perLevel[1] ? field("clvl", "Your level", 99) : ""}`;
      draw();
    };
    const draw = () => {
      const n = (k) => Math.max(0, Number(s[k]) || 0), item = chosen(), clvl = Math.min(99, n("clvl") || 1);
      const base = D2.bases.find((b) => b.code === (item?.code || s.code));
      let def = item?.def;
      if (custom()) { const pair = (a, b) => [Math.min(n(a), n(b)), Math.max(n(a), n(b))]; def = { ed: pair("edLo", "edHi"), flat: pair("flatLo", "flatHi"), perLevel: [0, 0], eth: "can" }; }
      const superior = item?.types ? n("superior") : 0;
      if (superior) def = { ...def, ed: def.ed.map((v) => v + superior) };
      const raised = item?.types ? superior > 0 : def.ed[1] > 0;
      const steps = item?.types ? [] : base.up.map((c) => D2.bases.find((b) => b.code === c)).filter(Boolean);
      const cell = (b, first, ethereal) => { const [lo, hi] = ITEMS.defense(b, def, { raised: first && raised, ethereal, clvl }); return N(lo === hi ? num(lo) : `${num(lo)}-${num(hi)}`); };
      const can = { can: [true, true], never: [true, false], always: [false, true] }[def.eth];
      $("#list").innerHTML = `${table(["", "Base", "Base defense", ...(can[0] ? ["Not ethereal"] : []), ...(can[1] ? ["Ethereal"] : [])], [base, ...steps].map((b, i) => row([i ? "Upgraded" : item?.types || custom() ? "Made" : "Found", `<b>${esc(b.name)}</b>`, N(b.def.join("-")), ...(can[0] ? [cell(b, !i, false)] : []), ...(can[1] ? [cell(b, !i, true)] : [])])))}
        <p>Enhanced Defense ${def.ed[0] === def.ed[1] ? def.ed[0] : def.ed.join("-")}%, flat defense ${def.flat[0] === def.flat[1] ? def.flat[0] : def.flat.join(" to ")}${def.perLevel[1] ? `, plus ${def.perLevel[1] / 8} per level` : ""}.${def.eth === "never" ? (item.kind === "Set items" ? " Set items are never ethereal." : " Indestructible items are never ethereal.") : ""}${item?.tag ? tag(item.tag) : ""}</p>`;
      save();
    };
    form.addEventListener("input", (e) => { s[e.target.name] = e.target.value; if (e.target.tagName === "SELECT") { const name = e.target.name; inputs(); $(`[name=${name}]`, form).focus(); } else draw(); });
    inputs();
  };

  pages.block = () => {
    const s = (state.inputs.block ||= { cls: "pal", level: 90, shield: "Monarch", bonus: 0, dex: 100 });
    const shields = D2.bases.filter((b) => b.block);
    main.innerHTML = `<h1>Block chance</h1><p>Chance = shield block x (Dexterity - 15) / (2 x level), up to 75%. It falls to a third while you run.</p><div class="form"></div><div id="list"></div>`;
    const draw = () => {
      const usable = shields.filter((b) => !b.cls || b.cls === s.cls);
      if (!usable.some((b) => b.name === s.shield)) s.shield = "Monarch";
      $(".form").innerHTML = `<label>Class<select name="cls">${options(Object.entries(D2.classNames), s.cls)}</select></label><label>Level<input name="level" type="number" min="1" max="99" value="${esc(s.level)}"></label><label>Shield<select name="shield">${options(usable.map((b) => [b.name, b.name]), s.shield)}</select></label><label>Bonus block % (item, Holy Shield)<input name="bonus" type="number" min="0" max="200" value="${esc(s.bonus)}"></label><label>Dexterity<input name="dex" type="number" min="0" max="999" value="${esc(s.dex)}"></label>`;
      answer();
    };
    const answer = () => {
      const level = Math.min(99, Math.max(1, Number(s.level) || 1));
      const total = D2.bases.find((b) => b.name === s.shield).block + D2.classes.find((c) => c.code === s.cls).block + (Number(s.bonus) || 0);
      const chance = Math.max(0, Math.min(75, Math.floor((total * ((Number(s.dex) || 0) - 15)) / (2 * level))));
      $("#list").innerHTML = `<p class="answer">${chance}% chance to block now. You need ${Math.ceil((150 * level) / total) + 15} Dexterity for 75%.</p><p>Shield block with class bonus: ${total}%.</p>`;
      save();
    };
    $(".form").addEventListener("input", (e) => { s[e.target.name] = e.target.value; if (e.target.name === "cls") draw(); else answer(); });
    draw();
  };

  pages.classes = () => {
    const total = D2.xp[D2.xp.length - 1][1];
    main.innerHTML = `<h1>Classes and experience</h1>
      <h2>Starting attributes and gains</h2>${table(["Class", "Str", "Dex", "Vit", "Eng", "Life", "Mana", "Life / Mana / Stamina per level", "Life per Vit", "Mana per Eng", "Stamina per Vit", "Skill trees"], D2.classes.map((c) => row([`<b>${c.name}</b>`, N(c.str), N(c.dex), N(c.vit), N(c.int), N(c.life), N(c.mana), N(c.perLevel.join(" / ")), ...c.perPoint.map(N), esc(c.tabs.join(", "))])))}
      <h2>Total points</h2><p>110 skill points: 98 from levels, 3 Den of Evil, 3 Radament, 6 Izual. 505 stat points: 490 from levels, 15 Lam Esen's Tome.</p>
      <h2>Skill grand charms</h2><p>All need item level 50 and character level 42. The tier is the original author's opinion and predates the Warlock.</p>${table(["Prefix", "Tree", "Class", "Tier"], D2.skillers.map((k) => row([`<span class="magic">${esc(k.prefix)}</span>`, esc(k.tab), cls(k.cls), k.tier || "-"])))}
      <h2>Experience</h2><p>Experience rate is the share of monster experience you keep at that level, before the level difference penalty.</p>${table(["Level", "To next level", "Total for next level", "Share of level 99", "Rate"], D2.xp.map(([l, t, r], i) => row([N(l), N(num(t - (i ? D2.xp[i - 1][1] : 0))), N(num(t)), N(((100 * t) / total).toFixed(l < 60 ? 4 : 1) + "%"), N(((100 * r) / 1024).toFixed(r < 100 ? 2 : 0) + "%")])))}`;
  };

  pages.mercs = () => {
    main.innerHTML = `<h1>Mercenaries</h1><p>RotW rules. In Reign of the Warlock Act 2 offers all six auras from Nightmare on. In LoD, Thorns, Holy Freeze and Might are Nightmare only, and Nightmare has only those three.</p>${table(["Act", "Mercenary", "Skills", "Hire in (from level)"], D2.mercs.map((m) => row([N(m.act), m.name, esc(m.skills.join(", ")), Object.entries(m.difficulties).map(([d, l]) => `${d} (${l})`).join(", ")])))}<h2>Belts</h2>${table(["Potion slots", "Belts"], [...new Set(D2.belts.map((b) => b[1]))].map((n) => row([N(n), D2.belts.filter((b) => b[1] === n).map((b) => esc(b[0])).join(", ")])))}`;
  };

  // -- world
  const zoneName = (i) => D2.zones[i].map((id) => D2.areas.find((a) => a.id === id)?.name).filter(Boolean).join(", ");
  pages.areas = (query) => {
    shell("Areas and maps", `<p>Directions count from the entrance. ${D2.directionLegend.map(([a, b]) => `<b>${a}:</b> ${b}`).join(" ")}</p>`);
    filtered(`${Q}<label>Act <select name="act"><option value="">All</option>${options([1, 2, 3, 4, 5].map((n) => [n, n]))}</select></label><label><input name="top" type="checkbox"> Hell level 85</label><label><input name="wp" type="checkbox"> Waypoint</label><label>Not immune to <select name="im"><option value="">-</option>${options(["Physical", "Magic", "Fire", "Lightning", "Cold", "Poison"].map((n) => [n, n]))}</select></label>`, (f) => {
      const rows = nameFirst(D2.areas.filter((a) => has(f.q, a.name, a.dir) && (!f.act || a.act === Number(f.act)) && (!f.top || a.levels?.[2] >= 85) && (!f.wp || a.wp) && (!f.im || (a.levels && !a.immune.includes(f.im)))), f.q);
      const acts = f.q ? [0] : [1, 2, 3, 4, 5].filter((n) => rows.some((a) => a.act === n));
      return [acts.map((act) => (act ? `<h2>Act ${act}</h2>` : "") + table(["Area", "Normal", "NM", "Hell", "Way to the next area", "Immune monsters in Hell"], rows.filter((a) => !act || a.act === act).map((a) => row([`<td class="nw name">${esc(a.name)}${a.wp ? " " + icon("wp", "Waypoint") : ""}</td>`, ...(a.levels ? a.levels.map((l) => `<td class="n${l >= 85 ? " hit" : ""}">${l}</td>`) : ['<td class="dim" colspan="3">no monsters</td>']), esc(a.dir || ""), immune(a.immune)])), true)).join("") + '<p class="dim">Immunities come from the normal monster list of each area. Bosses, minions they bring and random unique modifiers can add more.</p>', rows.length];
    }, query);
  };

  pages.terror = () => {
    const t = D2.terror, cap = (s) => s[0].toUpperCase() + s.slice(1);
    main.innerHTML = `<h1>Terror zones</h1><p>A new group every ${t.minutes} minutes. Monsters are ${t.boost} levels above your level and give ${t.xp}% more experience, within these monster level limits: ${Object.entries(t.bounds).map(([d, b]) => `${cap(d)} ${b.join("-")}`).join(", ")}.</p>
      <h2>Groups</h2>${table(["Act", "Areas", "Hell level", "Immune in Hell"], D2.zones.map((ids, i) => { const list = ids.map((id) => D2.areas.find((a) => a.id === id)).filter((a) => a?.levels); return row([N(list[0].act), esc(zoneName(i)), N([...new Set([Math.min(...list.map((a) => a.levels[2])), Math.max(...list.map((a) => a.levels[2]))])].join("-")), immune([...new Set(list.flatMap((a) => a.immune))])]); }), true)}
      <h2>Heralds of Terror</h2><p>Hell only. Any kill in a terror zone can call one, and each one that spawns raises the next tier. Lightning strikes the corpse 5 seconds before it arrives.</p>${table(["Tier", "Extra life", "Extra damage", "Minions", "Modifiers"], t.tiers.map((r, i) => row([N(i + 1), N(r[0] + "%"), N(r[1] + "%"), N(r[2]), N(r[3])])))}
      <h2>Worldstone Shards</h2><p>${D2.notes.shards}</p>${plain(D2.farming.shards, ["Shard", "Terrorizes"])}`;
  };

  pages.farming = () => {
    const f = D2.farming, sunder = D2.cube.filter((c) => c.group === "Sunder charms");
    main.innerHTML = `<h1>Farming and events</h1><div class="cols">
      ${section("Pandemonium Event", "<p>Hell only. Three different keys open a random portal in Harrogath. Three different organs open Tristram.</p>" + plain(f.pandemonium.keys, ["Kill", "In", "Get"]) + plain(f.pandemonium.organs, ["Portal", "Boss", "Get"]))}
      ${section("Colossal Ancients", `<p>Hell only. Cube all five statues to open the Colossal Summit. The last Ancient you kill decides the jewel.</p>${plain(f.statues, ["Boss", "Statue"])}<p>${D2.notes.statues}</p>${plain(f.colossalJewels, ["Killed last", "Jewel"])}`)}
      ${section("Respec token", "<p>Cube all four essences for a Token of Absolution.</p>" + plain(f.essences, ["Boss", "Essence"]))}
      ${section("Diablo Clone", `<p>Offline: sell one Stone of Jordan. He replaces the next super unique you meet in Hell. Online: Stones sold across the region move the messages below.</p><ol>${f.cloneMessages.map((m) => `<li>${esc(m)}</li>`).join("")}</ol><p>Type /uberdiablo in chat for the current stage. He drops Annihilus.</p>`)}
      ${section("Hellforge", plain(f.hellforge, ["Difficulty", "Random rune"]))}
      ${section("Leveling", plain(D2.leveling.power, ["Level", "Where"]) + plain(D2.leveling.bestAct, ["Best act", "1", "2", "3", "4", "5"]) + `<p>${esc(D2.leveling.swordBases)}</p>`)}
      </div>${section("Renewed Sunder Charms", table(["Put in", "Get"], sunder.map((c) => row([esc(c.in), `<b class="unique">${esc(c.out)}</b>`]))))}
      ${section("Level 85 areas", `<p>These can drop everything. <a href="#areas">Filter all areas</a></p>${table(["Act", "Area", "Immune in Hell"], D2.areas.filter((a) => a.levels?.[2] === 85).map((a) => row([N(a.act), esc(a.name), immune(a.immune)])))}`)}`;
  };

  pages.speedrun = () => {
    const s = D2.speedrun;
    main.innerHTML = `<h1>Speedrun and ladder start</h1><p>Map directions for each step are under <a href="#areas">Areas and maps</a>.</p>${s.acts.map((a) => `<h2>${a.name}</h2><ol>${a.route.map((r) => `<li>${esc(r)}</li>`).join("")}</ol><h3>Tips</h3>${list(a.tips)}`).join("")}<h2>What to shop for</h2>${list(s.shop)}<h2>General tips</h2>${list(s.tips)}<h2>Sample builds</h2><ul>${s.builds.map(([n, t, u]) => `<li><b>${esc(n)}:</b> ${esc(t)} ${link(u, "Video")}</li>`).join("")}</ul>`;
  };

  pages.shopping = () => {
    const g = D2.gamble, pct = (n) => `${(n / 1000).toFixed(2)}%`;
    main.innerHTML = `<h1>Shopping and gambling</h1><h2>Worth shopping for</h2>${plain(D2.shopping, ["Item", "Item level", "Your level", "Where"])}<h2>Vendor item level</h2>${plain(D2.vendorLevels, ["Vendor", "Highest item level"])}<h2>Gambling odds</h2><p>Item level is your level, minus 5 to plus 4.</p>${plain([["Unique", pct(g.unique)], ["Set", pct(g.set)], ["Rare", pct(g.rare)], ["Magic", pct(100000 - g.unique - g.set - g.rare)]], ["Quality", "Chance"])}`;
  };

  pages.news = () => { main.innerHTML = `<h1>What changed</h1>${D2.whatsNew.map((n) => `<h2>${esc(n.title)}</h2>${list(n.points)}<p>${link(n.url, "Blizzard's notes")}</p>`).join("")}`; };
  pages.help = () => {
    main.innerHTML = `<h1>Glossary, links and credits</h1><h2>Glossary</h2>${plain(D2.glossary, ["Term", "Meaning"])}${D2.links.map(([t, l]) => `<h2>${t}</h2><ul>${l.map(([n, u]) => `<li>${link(u, n)}</li>`).join("")}</ul>`).join("")}<h2>Credits</h2>${table(["Used for", "Source"], D2.credits.map(([w, n, u]) => row([esc(w), link(u, n)])))}<p class="dim">Game data from ${D2.season.dataDate}. Diablo and its artwork belong to Blizzard Entertainment. This is a fan page.</p>
      <h2>Saved data</h2><p>Owned runes, stars, found items and calculator inputs are stored in this browser only.</p><button id="reset">Delete saved data</button>`;
    $("#reset").onclick = () => { if (confirm("Delete your owned runes, stars, found items and calculator inputs?")) { try { localStorage.removeItem(KEY); } catch { /* nothing stored */ } location.reload(); } };
  };

  // ---- navigation ------------------------------------------------------------------
  const NAV = [
    ["", [["quick", "Quick reference"]]],
    ["Items", [["runes", "Runes"], ["runewords", "Runewords"], ["uniques", "Uniques"], ["sets", "Sets"], ["bases", "Bases and sockets"], ["identify", "Identify by base"], ["gems", "Gems"], ["cube", "Cube and crafting"], ["affixes", "Affix calculator"], ["ring", "Rare ring value"], ["grail", "Holy Grail"]]],
    ["Character", [["breakpoints", "Breakpoints"], ["ias", "Attack speed"], ["block", "Block chance"], ["defense", "Defense"], ["classes", "Classes and XP"], ["mercs", "Mercenaries, belts"]]],
    ["World", [["areas", "Areas and maps"], ["terror", "Terror zones"], ["farming", "Farming and events"], ["speedrun", "Speedrun"], ["shopping", "Shopping, gambling"]]],
    ["More", [["news", "What changed"], ["help", "Glossary and links"]]],
  ];
  $(".brand").insertAdjacentHTML("afterbegin", icon("rune-ber"));
  $("#version").textContent = `Patch ${D2.season.patch}, Season ${D2.season.ladder}`;
  $("#nav").innerHTML = NAV.map(([g, items]) => (g ? `<h2>${g}</h2>` : "") + items.map(([id, l]) => `<a href="#${id}">${l}</a>`).join("")).join("");
  $("#jump").innerHTML = NAV.map(([g, items]) => (g ? `<optgroup label="${g}">${options(items)}</optgroup>` : options(items))).join("");
  $("#jump").onchange = (e) => (location.hash = e.target.value);

  function go() {
    const [id, ...rest] = location.hash.slice(1).split("/");
    if (id === "main") return;
    const page = Object.hasOwn(pages, id) ? id : "quick";
    let query = "";
    try { query = decodeURIComponent(rest.join("/")); } catch { /* malformed link: open the page unfiltered */ }
    hideTip();
    pages[page](query);
    $$("#nav a").forEach((a) => (a.hash === "#" + page ? a.setAttribute("aria-current", "page") : a.removeAttribute("aria-current")));
    $("#jump").value = page;
    document.title = `${$("h1").textContent} - D2R Cheat Sheet`;
    scrollTo(0, 0);
  }
  addEventListener("hashchange", go);

  // ---- search ------------------------------------------------------------------------
  const index = [
    ...NAV.flatMap(([, items]) => items.map(([id, l]) => [l, "Page", id])),
    ...D2.runewords.map((r) => [r.name, "Runeword", "runewords/" + encodeURIComponent(r.name), "w:" + r.name, "runeword"]),
    ...D2.uniques.map((u) => [u.name, "Unique " + u.base, "uniques/" + encodeURIComponent(u.name), "u:" + u.name, "unique"]),
    ...D2.sets.flatMap((s) => [[s.name, "Set", "sets/" + encodeURIComponent(s.name)], ...s.items.map((i) => [i.name, "Set " + i.base, "sets/" + encodeURIComponent(i.name), "s:" + i.name, "set"])]),
    ...D2.bases.map((b) => [b.name, "Base " + b.kind, "bases/" + encodeURIComponent(b.name)]),
    ...D2.areas.map((a) => [a.name, "Area, act " + a.act, "areas/" + encodeURIComponent(a.name)]),
    ...D2.runes.map((r) => [r.name + " rune", "Rune", "runes", "r:" + r.name, "rune"]),
    ...D2.cube.map((c) => [c.out, "Cube: " + c.in, "cube/" + encodeURIComponent(c.out)]),
    ...D2.glossary.map((g) => [g[0], g[1], "help"]),
  ];
  const box = $("#search"), results = $("#results");
  let active = -1;
  const close = () => { hideTip(); results.hidden = true; active = -1; };
  box.addEventListener("input", () => {
    const q = box.value.trim().toLowerCase();
    active = -1;
    if (!q) return close();
    const words = q.split(/\s+/);
    const hits = index.filter(([l, k]) => words.every((w) => `${l} ${k}`.toLowerCase().includes(w))).sort((a, b) => b[0].toLowerCase().startsWith(q) - a[0].toLowerCase().startsWith(q) || b[0].toLowerCase().includes(q) - a[0].toLowerCase().includes(q)).slice(0, 30);
    results.innerHTML = hits.length ? hits.map(([l, k, h, tip, color]) => `<a href="#${h}"${tip ? ` class="${color}" data-tip="${esc(tip)}"` : ""}>${esc(l)}<small>${esc(k)}</small></a>`).join("") : "<p>No match. To search item stats, use the filter on the Uniques, Sets or Runewords page.</p>";
    results.hidden = false;
  });
  box.addEventListener("keydown", (e) => {
    const links = $$("a", results);
    if (e.key === "Escape") { box.value = ""; close(); }
    if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); if (!links.length) return; active = (active + (e.key === "ArrowDown" ? 1 : -1) + links.length) % links.length; links.forEach((l, i) => l.classList.toggle("on", i === active)); links[active].scrollIntoView({ block: "nearest" }); hideTip(); if (links[active].dataset.tip) showTip(links[active]); }
    if (e.key === "Enter" && links.length) { links[Math.max(0, active)].click(); }
  });
  results.addEventListener("click", (e) => { if (e.target.closest("a")) { box.value = ""; close(); box.blur(); } });
  document.addEventListener("click", (e) => { if (!e.target.closest(".search")) close(); });
  document.addEventListener("keydown", (e) => { if (e.key === "/" && !/INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName)) { e.preventDefault(); box.focus(); } });

  go();
})();
