const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const LOOT = require('../web/loot.js');

const page = fs.readFileSync(path.join(__dirname, '../dist/index.html'), 'utf8');
const D2 = JSON.parse(page.match(/const D2=(.*);$/m)[1]);
const setItems = D2.sets.flatMap((s) => s.items);
const source = (name) => D2.odds.sources.find((s) => s.name === name);
const find = (name) => {
  const isUnique = D2.uniques.some((u) => u.name === name);
  const rivals = isUnique ? D2.uniques : setItems;
  return {
    item: rivals.find((i) => i.name === name),
    quality: isUnique ? 'unique' : 'set',
    rivals,
  };
};
const oneIn = (name, from, magicFind = 0, players = 1) =>
  1 / LOOT.perKill(find(name), source(from), D2.odds, { magicFind, players });

// Published by d2r.org for build 3.4.95032, read on 2026-12-30.
for (const [name, from, magicFind, players, published] of [
  ["Horazon's Countenance", 'Diablo', 0, 1, 770],
  ["Horazon's Countenance", 'Diablo', 0, 3, 702],
  ["Horazon's Countenance", 'Diablo', 0, 7, 699],
  ["Horazon's Legacy", 'Baal', 0, 1, 1220],
  ["Horazon's Secrets", 'Mephisto', 0, 1, 1734],
  ["Horazon's Dominion", 'The Cow King', 0, 1, 847],
  ['Latent Cold Rupture', 'Andariel', 0, 1, 11886],
  ['Latent Cold Rupture', 'Andariel', 300, 1, 5036],
]) {
  test(`${name} from ${from} at ${magicFind}% and ${players} players`, () => {
    const own = oneIn(name, from, magicFind, LOOT.effectivePlayers(players));
    assert.ok(Math.abs(own / published - 1) < 0.006, `1 in ${own}, published 1 in ${published}`);
  });
}

test('an item above the level of the monster never drops there', () => {
  assert.equal(oneIn("Tyrael's Might", 'Andariel'), Infinity);
  assert.equal(oneIn("Cow King's Horns", 'Baal'), Infinity);
});

test('the quality test follows the two examples in the spec', () => {
  // Section 9.3: a drop class modifier of 983 on the least chance, and 300% Magic Find 35 levels up.
  assert.equal(LOOT.passes([1, 1, 6400], 983, 0, 0), 128 / 257);
  assert.equal(LOOT.passes([400, 1, 6400], 0, 136, 35), 128 / 19796);
});

test('Magic Find in stat lines', () => {
  const of = (line, clvl = 90) =>
    LOOT.lineMagicFind(`${line} Better Chance of Getting Magic Items`, clvl);
  assert.deepEqual(of('50%'), [50, 50]);
  assert.deepEqual(of('[30-50]%'), [30, 50]);
  assert.equal(LOOT.lineMagicFind('+50 to Life', 90), null);
  const perLevel = (range, clvl) =>
    LOOT.lineMagicFind(
      `${range}% Better Chance of Getting Magic Items (Based on Character Level)`,
      clvl,
    )[1];
  // Skullder's Ire gives 1.25% per level, Last Wish 0.5% and two items of Naj 1.5%.
  assert.deepEqual(
    [perLevel('1-123', 99), perLevel('1-123', 80), perLevel('0-49', 75), perLevel('1-148', 90)],
    [123, 100, 37, 135],
  );
});

test('set bonuses need enough different pieces', () => {
  const bonus = (...worn) =>
    LOOT.activeBonuses(D2.sets, worn, 90).reduce((n, b) => n + b.amount[1], 0);
  const [cloth, guard, belt] = [
    "Tal Rasha's Fine-Spun Cloth",
    "Tal Rasha's Guardianship",
    "Tal Rasha's Horadric Crest",
  ];
  assert.equal(bonus(cloth, guard), 0);
  assert.equal(bonus(cloth, guard, belt), 65);
  // The bonus of an item needs that item. Two of the same ring are one piece.
  assert.equal(bonus("Tancred's Weird", "Tancred's Skull"), 78);
  assert.equal(bonus("Tancred's Spine", "Tancred's Skull"), 0);
  assert.equal(bonus('Angelic Halo', 'Angelic Halo', 'Angelic Wings'), 0);
  assert.equal(bonus('Angelic Halo', 'Angelic Mantle', 'Angelic Wings'), 50);
});

test('the least Magic Find for an effect', () => {
  assert.equal(LOOT.neededFor(250, 'unique'), null);
  assert.equal(LOOT.neededFor(100, 'magic'), 100);
  for (const [quality, limit] of Object.entries(LOOT.LIMITS))
    for (let wanted = 0; wanted < limit; wanted += 7) {
      const value = LOOT.neededFor(wanted, quality);
      assert.ok(LOOT.effective(value, quality) >= wanted, `${quality} ${wanted}`);
      if (value) assert.ok(LOOT.effective(value - 1, quality) < wanted, `${quality} ${wanted}`);
    }
});
