/* Browser smoke test. Usage: node tests/browser.cjs <dir with node_modules/playwright> [screenshot dir] */
const path = require('node:path');
const assert = require('node:assert/strict');
const { chromium } = require(
  require.resolve('playwright', { paths: [path.resolve(process.argv[2])] }),
);
const shots = process.argv[3];

const PAGE = 'file://' + path.resolve(__dirname, '../dist/index.html');
// The checks run in this order, in one browser tab.
const CHECKS = [];
const check = (name, run) => CHECKS.push({ name, run });

check('every page fits every window and shows no raw values', async ({ page, url, ids }) => {
  assert.equal(ids.length, 57);
  for (const [name, width] of [
    ['wide', 1440],
    ['edge', 1281],
    ['tablet', 1000],
    ['phone', 390],
  ]) {
    await page.setViewportSize({ width, height: 1000 });
    for (const id of ids) {
      await page.goto(url + '#' + id);
      const r = await page.evaluate(() => ({
        over: document.documentElement.scrollWidth - innerWidth,
        text: document.querySelector('main').textContent,
      }));
      assert.ok(r.over <= 0, `${id} overflows by ${r.over}px at ${width}px`);
      assert.ok(r.text.length > 80, `${id} is empty`);
      assert.ok(
        !/undefined|NaN|\[object|null/.test(r.text),
        `${id} shows a raw value: ${r.text.match(/.{30}(undefined|NaN|\[object|null).{30}/s)?.[0]}`,
      );
      if (shots) await page.screenshot({ path: path.join(shots, `${name}-${id}.png`) });
    }
  }
  await page.setViewportSize({ width: 1440, height: 1000 });
});

check('owned runes drive "Can make" and survive a reload', async ({ page, url }) => {
  // Runes owned drive "Can make", and survive a reload.
  await page.goto(url + '#runes');
  for (const r of ['Tal', 'Eth', 'Tal']) await page.click(`button[data-rune="${r}"][data-by="1"]`);
  await page.goto(url + '#runewords');
  await page.reload();
  await page.check('[name=can]');
  assert.deepEqual(await page.$$eval('#list .runeword', (n) => n.map((x) => x.textContent)), [
    'Stealth',
  ]);
  await page.fill('[name=q]', 'no such thing');
  assert.match(await page.innerText('#list'), /Nothing matches/);
});

check('search jumps to a filtered page', async ({ page }) => {
  await page.keyboard.press('Escape');
  await page.fill('#search', 'veil of steel');
  await page.keyboard.press('Enter');
  await page.waitForSelector("h1:text('Unique items')");
  assert.match(await page.textContent('#list'), /Physical Damage Received Reduced by \[15-25\]%/);
});

check('renamed pages forward to the new ones', async ({ page, url }) => {
  // Pages that were renamed or merged forward to the new ones, with their filter.
  for (const [old, now, title] of [
    ['areas', 'acts', 'Acts, maps and waypoints'],
    ['bases/Monarch', 'items/Monarch', 'Base items'],
    ['speedrun', 'leveling', 'Leveling'],
    ['news', 'changelog', 'Changelog'],
  ]) {
    await page.goto(`${url}#${old}`);
    await page.waitForFunction((hash) => location.hash === `#${hash}`, now);
    assert.equal(await page.innerText('h1'), title);
  }
});

check('every link leads to a page that exists', async ({ page, url, ids }) => {
  // Every link inside a page leads to a page that exists.
  for (const id of ids) {
    await page.goto(`${url}#${id}`);
    const targets = await page.$$eval('main a[href^="#"]', (links) =>
      links.map((a) => a.hash.slice(1).split('/')[0]),
    );
    for (const target of new Set(targets))
      assert.ok(ids.includes(target), `${id} links to ${target}`);
  }
});

check('the items page shows what a base can become', async ({ page, url }) => {
  await page.goto(`${url}#items/Harlequin Crest`);
  assert.match(await page.innerText('#list'), /Shako\s+Elite[\s\S]*Harlequin Crest/);
});

check('the event notice shows only while the event runs', async ({ page, url }) => {
  for (const [now, shown] of [
    ['2026-12-28T12:00:00Z', 1],
    ['2027-01-06T19:00:00Z', 0],
  ]) {
    await page.clock.setFixedTime(new Date(now));
    await page.goto(url + '#shrines');
    await page.goto(url + '#quick');
    await page.waitForSelector("h1:text('Quick reference')");
    assert.equal(await page.locator('#event').count(), shown, now);
    await page.goto(url + '#terror');
    await page.waitForSelector("h1:text('Terror zones')");
    assert.equal(await page.locator('#event').count(), shown, now);
    // The event keeps its page after it ends.
    await page.goto(url + '#holidays');
    await page.waitForSelector("h1:text('Holiday Events')");
    const text = await page.innerText('main');
    assert.match(text, shown ? /Running now/ : /Over\./);
    assert.match(text, /January 6, 2027 at 11 AM PST/);
    assert.equal(await page.locator('main tbody tr').count(), 19);
  }
});

check('pages show their pictures', async ({ page, url }) => {
  // Charms and event materials show their pictures.
  for (const [id, least] of [
    ['charms', 24],
    ['shrines', 19],
    ['belts', 15],
    ['vendors', 24],
    ['gambling', 3],
    ['mercs', 30],
    ['runefarming', 1],
    ['runebases', 21],
    ['defense', 2],
    ['block', 1],
    ['hit', 1],
    ['affixes', 1],
    ['tokens', 10],
    ['keys', 6],
    ['organs', 6],
    ['statues', 10],
    ['shards', 5],
    ['pandemonium', 14],
    ['ancients', 28],
    ['uniques', 415],
    ['sets', 140],
    ['items', 508],
    ['quests', 27],
    ['mechanics', 12],
    ['mfgear', 63],
    ['odds', 28],
    ['crafting', 24],
    ['keep', 16],
    ['mana', 55],
    ['skills', 30],
  ]) {
    await page.goto(`${url}#${id}`);
    const widths = await page.$$eval('main .art', (all) =>
      Promise.all(
        all.map((img) => {
          // Pictures further down load only when they are scrolled to.
          img.loading = 'eager';
          return img.decode().then(() => img.naturalWidth);
        }),
      ),
    );
    assert.ok(widths.length >= least && widths.every(Boolean), `${id}: ${widths.length} pictures`);
  }
});

check('every monster on the odds page has a picture', async ({ page, url }) => {
  // The Harlequin Crest drops from every monster in the list.
  await page.goto(url + '#odds/Harlequin Crest');
  const rows = page.locator('#list table').first().locator('tbody tr');
  const names = await rows.allInnerTexts();
  for (const name of ['The Cow King', 'Pindleskin', 'Council member', 'Champion', 'Unique monster'])
    assert.ok(
      names.some((text) => text.trim().startsWith(name)),
      name,
    );
  assert.equal(await rows.locator('.art').count(), names.length);
});

check('runewords are gold, crafted items and runes orange', async ({ page, url }) => {
  const color = (selector) =>
    page
      .locator(selector)
      .first()
      .evaluate((el) => getComputedStyle(el).color);
  await page.goto(url + '#uniques');
  const gold = await color('main .unique');
  await page.goto(url + '#runes');
  const orange = await color('main .rune');
  assert.notEqual(gold, orange);
  await page.goto(url + '#runebases');
  assert.equal(await color('main .runeword'), gold);
  for (const id of ['cube/Crafting', 'crafting']) {
    await page.goto(`${url}#${id}`);
    assert.equal(await color('main .crafted'), orange, id);
    assert.equal(await color('main td .rune'), orange, id);
  }
});

check('valuable charms', async ({ page, url }) => {
  await page.goto(url + '#charms');
  const charms = await page.innerText('main');
  assert.match(charms, /3\/20\/20\s+Fine Small Charm of Vita[\s\S]*?\[16-20\] to Life\s+39\s+61/);
  assert.match(charms, /451 poison\s+Pestilent Small Charm of Anthrax[\s\S]*?\s80\s+94/);
  const headings = await page.locator('main h2').allInnerTexts();
  assert.deepEqual(headings, [
    'Valuable charms',
    'Skill grand charms',
    'Original unique charms',
    'Sunder charms',
    'Latent sunder charms',
    'Renewed sunder charms',
  ]);
});

check('crafting recipes show four ingredients', async ({ page, url }) => {
  await page.goto(url + '#cube/Crafting');
  await page.waitForSelector('.parts');
  assert.equal(await page.locator('#list tbody tr').count(), 36);
  const parts = await page.$$eval('.parts', (all) =>
    all.map((p) => p.querySelectorAll('img').length),
  );
  assert.deepEqual(parts, Array(36).fill(4));
});

check('drops, runeword bases, keys and mercenaries', async ({ page, url }) => {
  // Drops: the numbers come from the game's own formula and tables.
  await page.goto(url + '#drops');
  await page.waitForSelector("h1:text('Magic Find and drops')");
  assert.match(await page.innerText('main'), /300%\s+\+136%\s+\+187%\s+\+200%\s+\+300%/);
  await page.goto(url + '#runebases');
  await page.waitForSelector("h1:text('Runeword bases')");
  assert.match(await page.innerText('main'), /Phase Blade\s+5\s+Grief\s+never\s+1 in 6/);
  await page.goto(url + '#keys');
  await page.waitForSelector("h1:text-is('Keys')");
  assert.match(await page.innerText('main'), /Key of Terror\s+1 in 14\s+1 in 10/);
  await page.goto(url + '#mercs');
  assert.equal(await page.locator('.merc > .art').count(), 4);
  // Scrolling closes a tooltip, so scroll to the item first and let that finish.
  await page.locator('[data-tip="w:Infinity"]').scrollIntoViewIfNeeded();
  await page.waitForTimeout(300);
  await page.hover('[data-tip="w:Infinity"]');
  await page.waitForSelector('#tip:not([hidden])');
});

check('filters and search ignore apostrophes', async ({ page, url }) => {
  await page.goto(url + '#sets');
  for (const text of ['horazons', "Horazon's", 'horazon\u2019s']) {
    await page.fill('#main input[name="q"]', text);
    await page.waitForFunction(() => document.querySelectorAll('h2.set').length === 1);
    await page.fill('#search', text);
    assert.equal(await page.locator('#results a').count(), 6, text);
    await page.fill('#search', '');
  }
});

check('set bonuses and legends', async ({ page, url }) => {
  // Each set shows a column per number of items worn, and the pages explain their small print.
  await page.goto(url + '#sets/immortal king');
  await page.waitForFunction(() => document.querySelectorAll('h2.set').length === 1);
  assert.deepEqual(await page.locator('.set-bonus h3').allInnerTexts(), [
    '2 items',
    '3 items',
    '4 items',
    '5 items',
    'Full set (6)',
  ]);
  for (const id of ['sets', 'uniques']) {
    await page.goto(`${url}#${id}`);
    assert.deepEqual(await page.locator('.legend dt').allInnerTexts(), ['qlvl', 'TC'], id);
  }
});

check('recipes show an example item', async ({ page, url }) => {
  // Recipes for any weapon, armor, helm or shield show an example of it.
  for (const [group, recipes] of [
    ['Item upgrades', 12],
    ['Repair', 6],
  ]) {
    await page.goto(url + '#cube');
    await page.selectOption('select[name="g"]', group);
    await page.waitForFunction(
      (n) => document.querySelectorAll('#list tbody tr').length === n,
      recipes,
    );
    assert.equal(await page.locator('#list td .with-art').count(), recipes, group);
  }
});

check('icons keep their shape', async ({ page, url }) => {
  // Gems and runes are not square, so their box must not stretch them.
  await page.goto(url + '#cube/Crafting');
  await page.waitForSelector('.parts .icon');
  const fits = await page.$$eval('.icon', (all) => all.map((i) => getComputedStyle(i).objectFit));
  assert.deepEqual([...new Set(fits)], ['contain']);
});

check('the Battle.net page', async ({ page, url }) => {
  await page.goto(url + '#battlenet');
  await page.waitForSelector("h1:text('Battle.net')");
  assert.match(await page.innerText('main'), /TCP\s+1119\s+UDP\s+1119, 6120/);
});

check('the Steam page', async ({ page, url }) => {
  await page.goto(url + '#steam');
  await page.waitForSelector("h1:text('Steam')");
  assert.ok(
    (await page.innerText('main')).includes(
      'C:\\Users\\username\\Saved Games\\Diablo II Resurrected',
    ),
  );
  await page.setViewportSize({ width: 390, height: 900 });
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 390);
  await page.setViewportSize({ width: 1440, height: 1000 });
});

check('gem and rune stats have no colors', async ({ page, url }) => {
  for (const [id, title] of [
    ['gems', 'Gems'],
    ['runes', 'Runes'],
  ]) {
    await page.goto(`${url}#${id}`);
    await page.waitForSelector(`h1:text('${title}')`);
    assert.equal(await page.locator('main :is(.Fire, .Cold, .Lightning, .Poison)').count(), 0, id);
  }
});

check('armor looks', async ({ page, url }) => {
  await page.goto(url + '#looks');
  assert.equal(await page.locator('.look').count(), 16);
  await page.click('.look:has-text("Archon Plate")');
  assert.deepEqual(await page.locator('.look b').allInnerTexts(), [
    'Amazon',
    'Assassin',
    'Barbarian',
    'Druid',
    'Necromancer',
    'Paladin',
    'Sorceress',
    'Warlock',
  ]);
  const shownArmor = await page.$eval('select[name="armor"]', (s) => s.selectedOptions[0].text);
  assert.match(shownArmor, /Archon Plate/);
  await page.click('.look:has-text("Warlock")');
  assert.equal(await page.locator('.classes [aria-pressed="true"]').innerText(), 'Warlock');
  assert.equal(await page.locator('.look').count(), 16);
  assert.match(
    await page.$eval('.figure', (f) => getComputedStyle(f).backgroundImage),
    /^url\("blob:/,
  );
  await page.click('[data-cls="ama"]');
  // It fits a phone in both views.
  await page.setViewportSize({ width: 390, height: 900 });
  for (const by of ['armor', 'class']) {
    await page.click(`[data-by="${by}"]`);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 390, by);
  }
  await page.setViewportSize({ width: 1440, height: 1000 });
});

check('terror zones name every area', async ({ page, url }) => {
  // A zone names every area it covers, also one without monsters.
  await page.goto(url + '#terror');
  assert.match(await page.innerText('main'), /Hole Level 2, Forgotten Tower, Tower Cellar Level 1/);
});

check('quests', async ({ page, url }) => {
  await page.goto(url + '#quests');
  assert.match(await page.innerText('#list'), /Skill points\s+Den of Evil[^\n]*\s4\s+12/);
  await page.fill('#search', 'fallen angel');
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => location.hash === '#quests/The%20Fallen%20Angel');
  await page.waitForFunction(() => document.querySelector('#list table').rows.length === 2);
  assert.match(await page.innerText('#list'), /Izual[\s\S]*2 skill points/);
  assert.doesNotMatch(await page.innerText('#list'), /Permanent rewards/);
});

check('tooltips', async ({ page, url }) => {
  await page.goto(url + '#items');
  await page.fill('[name=q]', 'harlequin');
  await page.hover('#list [data-tip="u:Harlequin Crest"]');
  assert.match(await page.innerText('#tip'), /Shako[\s\S]*\+2 to All Skills/);
  await page.fill('#search', 'enigma');
  await page.press('#search', 'ArrowDown');
  assert.match(await page.innerText('#tip'), /\+1 to Teleport/);
  await page.press('#search', 'Escape');
  assert.equal(await page.isVisible('#tip'), false);
});

check('the table view is remembered', async ({ page, url }) => {
  await page.goto(url + '#uniques');
  await page.click('[data-view=table]');
  assert.ok(await page.$('#list table'));
  await page.goto(url + '#runewords');
  assert.ok(await page.$('#list table'));
  await page.click('[data-view=cards]');
});

check('runeword links open matching bases', async ({ page, url }) => {
  await page.goto(url + '#runewords/Spirit');
  await page.click('#list .bases a');
  await page.waitForSelector("h1:text('Base items')");
  assert.match(await page.innerText('#list'), /Monarch/);
  assert.doesNotMatch(await page.innerText('#list'), /Buckler/);
});

check('attack speed calculator', async ({ page, url }) => {
  // Calculators.
  await page.goto(url + '#ias');
  await page.selectOption('[name=cls]', 'ama');
  await page.selectOption('[name=skill]', 'Strafe');
  await page.selectOption('[name=weapon]', 'Grand Matron Bow');
  await page.fill('[name=fanaticism]', '20');
  await page.fill('[name=gearIAS]', '46');
  assert.match(await page.innerText('#list .answer'), /4 \+ 3x2 \+ 6 frames/);
  for (const c of await page.$$eval('[name=cls] option', (o) => o.map((x) => x.value))) {
    await page.selectOption('[name=cls]', c);
    for (const s of await page.$$eval('[name=skill] option', (o) => o.map((x) => x.value))) {
      await page.selectOption('[name=skill]', s);
      assert.doesNotMatch(await page.innerText('#list'), /undefined|NaN|Infinity/, `${c} ${s}`);
    }
  }
});

check('Magic Find calculator', async ({ page, url }) => {
  await page.goto(url + '#mf');
  assert.match(await page.innerText('#list .answer'), /^300% Magic Find: uniques drop 2\.36x/);
  await page.fill('[name=merc]', '100');
  assert.match(await page.innerText('#list .answer'), /^400% Magic Find/);
  await page.fill('[name=merc]', '0');
  assert.match(await page.innerText('.readout'), /^300% Magic Find[\s\S]*\+136% Unique/);
  assert.match(await page.innerText('.readout'), /^300% Magic Find\s+\+300% Magic/);
  assert.equal(await page.locator('.chart polyline').count(), 4);
  await page.focus('.chart svg');
  await page.keyboard.press('ArrowRight');
  assert.match(await page.innerText('.readout'), /^310% Magic Find/);
  await page.selectOption('[name=mode]', 'gear');
  for (const [slot, name] of [
    ['helm', "s:Tal Rasha's Horadric Crest"],
    ['armor', "s:Tal Rasha's Guardianship"],
    ['belt', "s:Tal Rasha's Fine-Spun Cloth"],
    ['boots', 'u:War Traveler'],
  ])
    await page.selectOption(`[name=${slot}]`, name);
  await page.fill('[name=topaz]', '2');
  // 88 + 15 + 50 from the items, 65 for three pieces, 2 x 24 for the gems.
  assert.match(await page.innerText('#list .answer'), /^266% Magic Find/);
  await page.selectOption('[name=rolls]', '0');
  assert.match(await page.innerText('#list .answer'), /^241% Magic Find/);
  await page.selectOption('[name=mode]', 'target');
  assert.match(await page.innerText('#list .answer'), /^You need 375% Magic Find/);
  await page.fill('[name=wanted]', '250');
  assert.match(await page.innerText('#list'), /No amount is enough/);
});

check('skills', async ({ page, url }) => {
  await page.goto(url + '#skills/Bind Demon');
  const card = page.locator('.skill', { hasText: 'Force an injured demon' });
  assert.match(await card.innerText(), /Chance to Bind\s+55%\s+19%\s+47%\s+55%\s+59%/);
  assert.match(await card.innerText(), /Extra Strong from level 5/);
  await page.fill('[name=level]', '1');
  assert.match(await card.innerText(), /Chance to Bind\s+19%/);
  await card.locator('summary').click();
  await card.locator('details table').waitFor();
  assert.equal(await card.locator('details tbody tr').count(), 40);
  for (const c of await page.$$eval('[name=cls] option', (o) => o.map((x) => x.value))) {
    await page.selectOption('[name=cls]', c);
    assert.equal(await page.locator('.skill').count(), 30, c);
    // The first skill of the first tree, which shows that the trees belong to the class.
    const firstSkills = {
      ama: 'Magic Arrow',
      sor: 'Fire Bolt',
      nec: 'Amplify Damage',
      pal: 'Sacrifice',
      bar: 'Bash',
      dru: 'Raven',
      ass: 'Fire Blast',
      war: 'Demonic Mastery',
    };
    assert.equal(await page.locator('.skill h3').first().innerText(), firstSkills[c]);
    assert.doesNotMatch(await page.innerText('#list'), /NaN|undefined|null|%d|%s/, c);
  }
  await page.fill('[name=level]', '');
  assert.doesNotMatch(await page.innerText('#list'), /NaN|undefined/);
  await page.fill('#search', 'hustle');
  assert.match(await page.innerText('#results'), /Hysteria[\s\S]*Mania/);
  await page.fill('#search', 'blessed hammer');
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => location.hash === '#skills/Blessed%20Hammer');
  await page.waitForFunction(() => document.querySelector('[name=cls]')?.value === 'pal');
  // The page scrolls to the skill of the link.
  await page.waitForFunction(
    () => Math.abs(document.getElementById('Blessed Hammer').getBoundingClientRect().top) < 200,
  );
});

check('mana regeneration calculator', async ({ page, url }) => {
  await page.goto(url + '#mana');
  assert.match(await page.innerText('#list'), /Insight on your mercenary \(Meditation 12\)/);
  assert.equal(await page.locator('main td .icon').count(), 3);
  await page.fill('[name=mana]', '2000');
  await page.fill('[name=warmth]', '0');
  await page.fill('[name=gear]', '100');
  assert.match(await page.innerText('#list .answer'), /^33\.2 mana per second/);
  await page.check('[name=shrine]');
  assert.match(await page.innerText('#list'), /Regenerate Mana in total\s+500%/);
  await page.uncheck('[name=shrine]');
  await page.fill('[name=perKill]', '10');
  await page.fill('[name=kills]', '60');
  // 33.2 from regeneration and 10 from one kill a second.
  assert.match(await page.innerText('#list .answer'), /^43\.2 mana per second/);
  assert.match(await page.innerText('#list'), /more than regeneration from 200 kills/);
  await page.fill('[name=mana]', '');
  await page.fill('[name=perKill]', '');
  await page.fill('[name=cost]', '');
  assert.match(await page.innerText('#list .answer'), /^0\.0 mana per second/);
  assert.doesNotMatch(await page.innerText('main'), /NaN|undefined|Infinity/);
});

check('experience calculator', async ({ page, url }) => {
  await page.goto(url + '#xpcalc');
  await page.fill('[name=level]', '98');
  assert.match(await page.innerText('#list .answer'), /per clear$/);
  assert.equal(await page.locator('#list tbody tr').count(), 25);
  const best = async () =>
    Number((await page.innerText('#list .answer')).match(/: ([\d,]+) per/)[1].replaceAll(',', ''));
  const plain = await best();
  await page.check('[name=terror]');
  assert.ok((await best()) > 2 * plain);
  for (const difficulty of ['normal', 'nightmare', 'hell'])
    for (const level of ['1', '', '50']) {
      await page.selectOption('[name=difficulty]', difficulty);
      await page.fill('[name=level]', level);
      assert.doesNotMatch(await page.innerText('main'), /NaN|undefined|Infinity/);
    }
  await page.goto(url + '#xp');
  assert.match(await page.innerText('main'), /8\s+43%\s+36%/);
});

check('staff mod calculator', async ({ page, url }) => {
  await page.goto(url + '#staffmods');
  const choose = (name, label) => page.selectOption(`[name=${name}]`, { label });
  await choose('skill1', 'Bone Spear');
  assert.match(await page.innerText('#list .answer'), /^1 in \d/);
  await choose('skill2', 'Bone Spirit');
  await page.fill('[name=ilvl]', '20');
  assert.equal(await page.innerText('#list .answer'), 'never');
  for (const type of await page.$$eval('[name=type] option', (all) => all.map((o) => o.value))) {
    await page.selectOption('[name=type]', type);
    assert.doesNotMatch(await page.innerText('main'), /NaN|undefined|Infinity/, type);
  }
});

check('drop odds', async ({ page, url }) => {
  await page.goto(url + "#odds/Horazon's Countenance");
  await page.fill('[name=mf]', '0');
  assert.match(await page.innerText('#list'), /Diablo\s+94\s+1 in 769/);
  for (const o of await page.$$eval('[name=item] option', (all) =>
    all.map((x) => x.value).filter((_, i) => i % 9 === 0),
  )) {
    await page.selectOption('[name=item]', o);
    assert.doesNotMatch(await page.innerText('#list'), /NaN|undefined|Infinity/, o);
  }
});

check('affix calculator', async ({ page, url }) => {
  await page.goto(url + '#affixes');
  await page.fill('.bar [name=q]', '10% faster cast');
  await page.check('#list [data-affix]');
  assert.match(await page.innerText('#odds .answer'), /^1 in \d+ \(/);
  for (const q of ['magic', 'crafted']) {
    await page.selectOption('[name=quality]', q);
    assert.match(await page.innerText('#odds .answer'), /^1 in \d/);
  }
  await page.fill('[name=clvl]', '');
  assert.doesNotMatch(await page.innerText('main'), /NaN|undefined|Infinity/);
  // A higher minimum makes the affix rarer, and clearing the ticks removes the field.
  await page.click('#clear');
  await page.selectOption('[name=quality]', 'rare');
  await page.fill('.bar [name=q]', 'cold resist');
  await page.check('#list [data-affix]');
  const odds = async () =>
    Number((await page.innerText('#odds .answer')).match(/1 in ([\d,]+)/)[1].replaceAll(',', ''));
  const any = await odds();
  const least = page.locator('#least input');
  await least.fill(await least.getAttribute('max'));
  assert.ok((await odds()) > any);
  await page.click('#clear');
  assert.equal(await least.count(), 0);
  for (const c of await page.$$eval('[name=code] option', (o) =>
    o.map((x) => x.value).filter((_, i) => i % 7 === 0),
  )) {
    await page.selectOption('[name=code]', c);
    assert.doesNotMatch(await page.innerText('main'), /NaN|undefined|Infinity/, c);
  }
});

check('rare ring calculator', async ({ page, url }) => {
  // A rule saved by an older version gives way to the original table.
  await page.goto(url + '#ring');
  await page.evaluate(() =>
    localStorage.setItem('d2r-rotw-cheatsheet', '{"inputs":{"ring":{"rule":"guide","life":26}}}'),
  );
  await page.reload();
  assert.equal(await page.inputValue('[name=rule]'), 'original');
  assert.match(await page.innerText('#list .answer'), /^1 point:/);
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  assert.match(await page.innerText('#list .answer'), /^5 points: Great ring/);
  await page.fill('[name=life]', '38');
  assert.match(await page.innerText('#list'), /5\.5 points: Elite[\s\S]*1 in [\d,]+ rare rings/);
  await page.fill('[name=life]', '55');
  assert.match(await page.innerText('#list'), /cannot roll 55 Life/);
  await page.fill('[name=life]', '38');
  // Three suffixes are in, so the others are closed until one is cleared.
  assert.ok(await page.isDisabled('[name=dex]'));
  assert.ok(await page.isDisabled('[name=ll]'));
  assert.match(await page.innerText('#suffixes'), /^3 of 3 used/);
  await page.fill('[name=str]', '');
  assert.ok(await page.isEnabled('[name=dex]'));
  await page.fill('[name=dex]', '15');
  assert.ok(await page.isDisabled('[name=str]'));
  await page.click('#clear');
  await page.fill('[name=str]', '13');
  // 13 Strength is a point in the original table and half a point under the 66% rule.
  assert.match(await page.innerText('#list .answer'), /^1 point:/);
  await page.selectOption('[name=rule]', 'thirds');
  assert.match(await page.innerText('#list .answer'), /^0\.5 points/);
  await page.selectOption('[name=rule]', 'traderie');
  assert.match(await page.innerText('#list .answer'), /^1 point:/);
  await page.click('#clear');
  assert.match(await page.innerText('#list'), /Enter at least one stat/);
});

check('defense calculator', async ({ page, url }) => {
  await page.goto(url + '#defense');
  assert.match(await page.innerText('#list'), /Boneweave[\s\S]*1,117-1,616[\s\S]*2,422/);
  for (const c of await page.$$eval('[name=item] option', (o) => o.map((x) => x.value))) {
    await page.selectOption('[name=item]', c);
    assert.doesNotMatch(await page.innerText('#list'), /NaN|undefined/, c);
  }
});

check('chance to hit calculator', async ({ page, url }) => {
  await page.goto(url + '#hit');
  assert.match(await page.innerText('#list'), /^\d+% chance to hit[\s\S]*Level 99, 2,847 defense/);
  await page.selectOption('[name=target]', 'player');
  await page.check('[name=running]');
  await page.fill('[name=block]', '75');
  assert.match(await page.innerText('#list'), /^100% chance to hit[\s\S]*75% get past the block/);
  await page.uncheck('[name=running]');
  await page.fill('[name=level]', '');
  await page.fill('[name=ar]', '');
  assert.match(await page.innerText('#list'), /^5% chance to hit/);
  for (const t of await page.$$eval('[name=target] option', (o) => o.map((x) => x.value))) {
    await page.selectOption('[name=target]', t);
    assert.doesNotMatch(await page.innerText('main'), /NaN|undefined|Infinity/, t);
  }
});

check('chance to block calculator', async ({ page, url }) => {
  await page.goto(url + '#block');
  await page.fill('[name=level]', '90');
  assert.match(await page.innerText('#list .answer'), /need 275 Dexterity/); // Monarch 22 + Paladin 30 = 52: 13500 / 52 + 15
});

check('broken and unknown addresses', async ({ page, url }) => {
  await page.goto(url + '#acts/%E0%A4%A');
  await page.goto(url + '#nonsense');
  assert.equal(await page.innerText('h1'), 'Quick reference');
});

/** Collect what must never happen on any page: script errors and network requests. */
function watch(page) {
  const problems = [];
  page.on('pageerror', (e) => problems.push(e.message));
  page.on('console', (m) => m.type() === 'error' && problems.push(m.text()));
  page.on(
    'request',
    (r) => !/^(file|data|blob):/.test(r.url()) && problems.push('network request: ' + r.url()),
  );
  return problems;
}

async function main() {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
    const problems = watch(page);
    await page.goto(PAGE);
    const ids = await page.$$eval('#nav a', (a) => a.map((x) => x.hash.slice(1)));
    for (const { name, run } of CHECKS) {
      try {
        await run({ page, url: PAGE, ids });
        assert.deepEqual(problems, []);
      } catch (error) {
        throw new Error(`check "${name}" failed at ${page.url().split('#')[1]}`, { cause: error });
      }
    }
    console.log(`${CHECKS.length} browser checks passed`);
  } finally {
    await browser.close();
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
