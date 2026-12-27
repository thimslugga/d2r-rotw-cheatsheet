const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const COMBAT = require('../web/combat.js');

const page = fs.readFileSync(path.join(__dirname, '../dist/index.html'), 'utf8');
const D2 = JSON.parse(page.match(/const D2=(.*);$/m)[1]);
const target = (kind, level, defense, running = false) => ({ kind, level, defense, running });

// Published examples: d2pvp's README, the Just Melee articles and the Chance to Hit sheet.
for (const [ar, level, defense, defLevel, expected] of [
  [8000, 90, 2661, 90, 75],
  [8000, 90, 2912, 90, 73],
  [24000, 99, 30000, 98, 44],
  [22765, 99, 44128, 99, 34],
  [28444, 99, 32668, 99, 46],
  [1, 99, 50000, 99, 5],
  [90000, 99, 10, 99, 95],
])
  test(`${ar} rating against ${defense} defense hits ${expected}%`, () => {
    assert.equal(COMBAT.hitChance({ level, ar }, target('player', defLevel, defense)), expected);
  });

test('minus target defense is halved against bosses and players', () => {
  const you = { level: 90, ar: 5000, lessDefense: 50 };
  const at = (kind) => COMBAT.hitChance(you, target(kind, 90, 5000));
  assert.equal(at('normal'), 66);
  assert.equal(at('unique'), 66);
  assert.equal(at('boss'), 57);
  assert.equal(at('player'), 57);
});

test("ignore target's defense works on normal monsters only", () => {
  const you = { level: 90, ar: 100, ignoreDefense: true };
  assert.equal(COMBAT.hitChance(you, target('normal', 90, 5000)), 95);
  for (const kind of ['unique', 'boss', 'player'])
    assert.equal(COMBAT.hitChance(you, target(kind, 90, 5000)), 5);
});

test('running players are always hit and block a third', () => {
  const runner = target('player', 99, 50000, true);
  assert.equal(COMBAT.hitChance({ level: 1, ar: 1 }, runner), 100);
  assert.equal(COMBAT.blockChance(75, runner), 25);
  assert.equal(COMBAT.blockChance(75, target('player', 99, 1)), 75);
});

// d2r.org's examples, from the user's melee notes: a block of 75 at level 90 and 99.
test('shield block and the Dexterity for 75%', () => {
  assert.equal(COMBAT.shieldBlock(75, 165, 90), 62);
  assert.equal(COMBAT.shieldBlock(75, 999, 90), 75);
  assert.equal(COMBAT.shieldBlock(75, 10, 90), 0);
  assert.equal(COMBAT.dexterityForBlock(75, 90), 195);
  assert.equal(COMBAT.dexterityForBlock(75, 99), 213);
});

test('rating needed is the smallest that works', () => {
  const you = { level: 90, ar: 0, lessDefense: 20 };
  const baal = target('boss', 99, 2847);
  for (const chance of [30, 60, 80]) {
    const ar = COMBAT.ratingFor(chance, you, baal);
    assert.ok(COMBAT.hitChance({ ...you, ar }, baal) >= chance);
    assert.ok(COMBAT.hitChance({ ...you, ar: ar - 1 }, baal) < chance);
  }
  assert.equal(COMBAT.ratingFor(95, { level: 50 }, target('normal', 85, 1000)), null);
});

test('open wounds by level', () => {
  // 45 x level - 1319 per frame above level 60, and 9 x level + 31 up to 15, in 256ths.
  assert.equal(COMBAT.openWounds(90), Math.floor((200 * 2731) / 256));
  assert.equal(COMBAT.openWounds(60), Math.floor((200 * 1381) / 256));
  assert.equal(COMBAT.openWounds(15), Math.floor((200 * 166) / 256));
  assert.equal(COMBAT.openWounds(1), Math.floor((200 * 40) / 256));
});

test('boss levels and defense come from the game tables', () => {
  const baal = D2.bosses.find((b) => b.name === 'Baal');
  assert.deepEqual([baal.level[2], baal.defense[2]], [99, 2847]);
});
