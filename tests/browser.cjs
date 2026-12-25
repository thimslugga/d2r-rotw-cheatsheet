/* Browser smoke test. Usage: node tests/browser.cjs <dir with node_modules/playwright> [screenshot dir] */
const path = require("node:path");
const assert = require("node:assert/strict");
const { chromium } = require(require.resolve("playwright", { paths: [path.resolve(process.argv[2])] }));
const shots = process.argv[3];

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  page.on("request", (r) => !/^(file|data):/.test(r.url()) && errors.push("network request: " + r.url()));
  const url = "file://" + path.resolve(__dirname, "../dist/index.html");
  await page.goto(url);
  const ids = await page.$$eval("#nav a", (a) => a.map((x) => x.hash.slice(1)));
  assert.equal(ids.length, 22);
  for (const [name, width] of [["wide", 1440], ["edge", 1281], ["tablet", 1000], ["phone", 390]]) {
    await page.setViewportSize({ width, height: 1000 });
    for (const id of ids) {
      await page.goto(url + "#" + id);
      const r = await page.evaluate(() => ({ over: document.documentElement.scrollWidth - innerWidth, text: document.querySelector("main").innerText }));
      assert.ok(r.over <= 0, `${id} overflows by ${r.over}px at ${width}px`);
      assert.ok(r.text.length > 80, `${id} is empty`);
      assert.ok(!/undefined|NaN|\[object|null/.test(r.text), `${id} shows a raw value: ${r.text.match(/.{30}(undefined|NaN|\[object|null).{30}/s)?.[0]}`);
      if (shots) await page.screenshot({ path: path.join(shots, `${name}-${id}.png`) });
    }
  }
  await page.setViewportSize({ width: 1440, height: 1000 });

  // Runes owned drive "Can make", and survive a reload.
  await page.goto(url + "#runes");
  for (const r of ["Tal", "Eth", "Tal"]) await page.click(`button[data-rune="${r}"][data-by="1"]`);
  await page.goto(url + "#runewords");
  await page.reload();
  await page.check("[name=can]");
  assert.deepEqual(await page.$$eval("#list .runeword", (n) => n.map((x) => x.textContent)), ["Stealth"]);
  await page.fill("[name=q]", "no such thing");
  assert.match(await page.innerText("#list"), /Nothing matches/);

  // Search jumps to a filtered page.
  await page.keyboard.press("Escape");
  await page.fill("#search", "veil of steel");
  await page.keyboard.press("Enter");
  await page.waitForSelector("h1:text('Unique items')");
  assert.match(await page.innerText("#list"), /Physical Damage Received Reduced by \[15-25\]%/);
  await page.check('[data-found="Veil of Steel"]');
  await page.goto(url + "#grail");
  assert.match(await page.innerText("#progress"), /Uniques\s+1 of/);

  // Runeword link opens matching bases.
  await page.goto(url + "#runewords/Spirit");
  await page.click("#list td a");
  await page.waitForSelector("h1:text('Base items')");
  assert.match(await page.innerText("#list"), /Monarch/);
  assert.doesNotMatch(await page.innerText("#list"), /Buckler/);

  // Calculators.
  await page.goto(url + "#ias");
  await page.selectOption("[name=cls]", "ama");
  await page.selectOption("[name=skill]", "Strafe");
  await page.selectOption("[name=weapon]", "Grand Matron Bow");
  await page.fill("[name=fanaticism]", "20");
  await page.fill("[name=gearIAS]", "46");
  assert.match(await page.innerText("#list .answer"), /4 \+ 3x2 \+ 6 frames/);
  for (const c of await page.$$eval("[name=cls] option", (o) => o.map((x) => x.value))) {
    await page.selectOption("[name=cls]", c);
    for (const s of await page.$$eval("[name=skill] option", (o) => o.map((x) => x.value))) {
      await page.selectOption("[name=skill]", s);
      assert.doesNotMatch(await page.innerText("#list"), /undefined|NaN|Infinity/, `${c} ${s}`);
    }
  }
  await page.goto(url + "#block");
  await page.fill("[name=level]", "90");
  assert.match(await page.innerText("#list .answer"), /need 275 Dexterity/); // Monarch 22 + Paladin 30 = 52: 13500 / 52 + 15
  await page.goto(url + "#areas/%E0%A4%A");
  await page.goto(url + "#nonsense");
  assert.equal(await page.innerText("h1"), "Quick reference");
  assert.deepEqual(errors, []);
  await browser.close();
  console.log("browser checks passed");
})().catch((e) => { console.error(e.message); process.exit(1); });
