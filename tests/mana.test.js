const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const MANA = require('../web/mana.js');

const page = fs.readFileSync(path.join(__dirname, '../dist/index.html'), 'utf8');
const D2 = JSON.parse(page.match(/const D2=(.*);$/m)[1]);

// The reference table of incendar.com, which rounds to one digit, read on 2026-12-30. Its row for
// 35 mana (0.3 to 1.3) is left out: it skips the first rounding of the game, which gives 0.2 to 0.9.
for (const [mana, ...expected] of [
  [100, 0.8, 1.6, 2.3, 3.1, 3.5],
  [400, 3.3, 6.6, 10.0, 13.3, 14.9],
  [1000, 8.3, 16.6, 24.9, 33.2, 37.3],
  [1600, 13.3, 26.6, 39.8, 53.1, 59.8],
])
  test(`regeneration of ${mana} mana`, () =>
    assert.deepEqual(
      [0, 100, 200, 300, 350].map((bonus) => Number(MANA.perSecond(mana, bonus).toFixed(1))),
      expected,
    ));

test('the worked examples of d2r.org', () => {
  assert.equal(MANA.perFrame(2000, 100), 340);
  assert.equal(MANA.perSecond(2000, 100).toFixed(1), '33.2');
  assert.equal(Math.round(MANA.secondsToFill(2000, 100)), 60);
  assert.equal(Math.round(MANA.secondsToFill(20, 0)), 205);
  assert.equal(Math.round(MANA.secondsToFill(100, 0)), 128);
});

test('a small pool follows both roundings of the game', () => {
  // 35 x 256 / 3,000 is 2.99, which counts as 2.
  assert.equal(MANA.perFrame(35, 0), 2);
  assert.equal(MANA.perFrame(35, 350), 9);
});

test('a small pool can waste a small bonus, and no mana gives none', () => {
  assert.equal(MANA.perSecond(20, 40), MANA.perSecond(20, 0));
  assert.equal(MANA.perSecond(0, 500), 0);
  assert.equal(MANA.secondsToFill(0, 0), 0);
});

test('Warmth, Meditation and the shrine come from the game tables', () => {
  const { warmth, meditation, shrine } = D2.manaRecovery;
  assert.deepEqual(
    [0, 1, 20].map((level) => MANA.skillBonus(warmth, level)),
    [0, 30, 258],
  );
  // Insight has Meditation level 12 to 17.
  assert.deepEqual(
    [12, 17].map((level) => MANA.skillBonus(meditation, level)),
    [575, 700],
  );
  assert.equal(shrine, 400);
});
