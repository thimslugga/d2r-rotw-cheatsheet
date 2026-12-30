const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const XP = require('../web/experience.js');

const page = fs.readFileSync(path.join(__dirname, '../dist/index.html'), 'utf8');
const D2 = JSON.parse(page.match(/const D2=(.*);$/m)[1]);
const [NORMAL, CHAMPION, UNIQUE, BOSS] = [0, 1, 2, 3];
const TERROR = { boost: 2, cap: 96, percent: 25 };
const player = (level, more = {}) => ({
  level,
  rate: D2.xp[level - 1][2],
  players: 1,
  party: 1,
  bonus: 0,
  terror: null,
  ...more,
});

// Pavke's experience calculator for Reign of the Warlock, read on 2026-12-30: level 98, 8 players,
// no party, 10% Annihilus. It counts the players after the kind of monster and the game before,
// which can move the rounding by 2 points.
const SHEET = player(98, { players: 8, bonus: 10 });
for (const [name, monster, normal, terrorized] of [
  ['Zombie champion, Blood Moor', [105, 67, CHAMPION], 123, 7538],
  ['Zombie unique, Blood Moor', [105, 67, UNIQUE], 205, 12437],
  ['Council member', [150, 82, UNIQUE], 520, 17754],
  ['Mephisto', [2131, 87, BOSS], 1691, 50569],
  ['Diablo', [3462, 94, BOSS], 54060, 53519],
  ['Baal', [6460, 99, BOSS], 53519, 53519],
])
  test(`experience for a ${name} matches Pavke's calculator`, () => {
    const near = (you, expected) => {
      const got = XP.perKill(monster, you, D2.xpScale.hell);
      assert.ok(Math.abs(got - expected) <= 2, `${got} for ${expected}`);
    };
    near(SHEET, normal);
    near({ ...SHEET, terror: TERROR }, terrorized);
  });

test('the penalty for a difference in level', () => {
  const percent = (you, monster) => {
    const [factor, divisor] = XP.levelShare(you, monster);
    return Math.round((100 * factor) / divisor);
  };
  assert.deepEqual(
    [5, 6, 7, 8, 9, 10, 40].map((gap) => percent(80, 80 - gap)),
    [100, 81, 62, 43, 24, 5, 5],
  );
  assert.deepEqual(
    [5, 6, 7, 8, 9, 10].map((gap) => percent(24, 24 + gap)),
    [100, 88, 68, 36, 15, 2],
  );
  assert.equal(percent(25, 50), 50);
});

test('a party of two shares 135%, and nobody passes level 99', () => {
  const alone = XP.perKill([100, 80, NORMAL], player(60, { players: 2 }), D2.xpScale.hell);
  const both = XP.perKill([100, 80, NORMAL], player(60, { players: 2, party: 2 }), D2.xpScale.hell);
  assert.ok(Math.abs((2 * both) / alone - (1 + 89 / 256)) < 0.001);
  assert.equal(XP.perKill([100, 99, NORMAL], { ...player(98), level: 99 }, D2.xpScale.hell), 0);
});

test('one kill gives at most 8,388,607 points before the penalties', () => {
  const you = player(60, { players: 8 });
  assert.equal(XP.perKill([1e6, 57, UNIQUE], you, D2.xpScale.hell), 8191 * 1024);
});

test('a terror zone never lowers a monster', () => {
  const low = player(40, { terror: TERROR });
  const plain = XP.perKill([100, 85, NORMAL], player(40), D2.xpScale.hell);
  const raised = XP.perKill([100, 85, NORMAL], low, D2.xpScale.hell);
  assert.ok(Math.abs(raised / plain - 1.25) < 0.001);
});
