const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ITEMS = require('../web/items.js');

const page = fs.readFileSync(path.join(__dirname, '../dist/index.html'), 'utf8');
const D2 = JSON.parse(page.match(/const D2=(.*);$/m)[1]);
const base = (code) => {
  const b = [...D2.bases, ...D2.trinkets].find((x) => x.code === code);
  return { ...b, sockets: b.sockets[2] };
};
const named = (list, name) => list.find((x) => x.name === name);
const { prefixes, suffixes } = D2.affixes;

// Best upgraded defense, normal and ethereal, as published in the original sheet's README.
for (const [name, steps, best, ethereal] of [
  ['Shaftstop', 1, 1616, 2422],
  ['Guardian Angel', 1, 1590, 2385],
  ['Skin of the Vipermagi', 1, 1034],
  ["Arreat's Face", 1, 504, 756],
  ['Crown of Thieves', 1, 495, 741],
  ["Jalal's Mane", 1, 477],
  ["Kira's Guardian", 1, 180, 210],
  ['Vampire Gaze', 1, 314, 470],
  ['Herald of Zakarum', 1, 579, 867],
  ['Homunculus', 1, 444],
  ['Gore Rider', 1, 213],
  ['Waterwalk', 1, 201],
  ['Goldwrap', 1, 92],
  ['Goldwrap', 2, 130],
  ['Bloodfist', 1, 56],
  ['Bloodfist', 2, 88],
  ['Magefist', 1, 71],
  ['Magefist', 2, 98],
  ['Chance Guards', 1, 72],
  ['Chance Guards', 2, 102],
  ['Frostburn', 1, 93],
  ['Frostburn', 2, 115],
]) {
  test(`${name} upgraded ${steps}x`, () => {
    const item = named(D2.uniques, name);
    const target = base(base(item.code).up[steps - 1]);
    const top = (eth) =>
      ITEMS.defense(target, item.def, { raised: false, ethereal: eth, clvl: 99 })[1];
    assert.equal(top(false), best);
    if (ethereal) assert.equal(top(true), ethereal);
  });
}

test('Fortitude in an ethereal Archon Plate (original sheet: 1845 to 2358)', () => {
  const armor = named(D2.runewords, 'Fortitude').variants.find((v) => v.on === 'Body armor');
  const bare = { ...armor.def, flat: [0, 0] };
  assert.deepEqual(
    ITEMS.defense(base('utp'), bare, { raised: false, ethereal: true, clvl: 1 }),
    [1845, 2358],
  );
});

test('a found unique with enhanced defense starts from maximum base + 1', () => {
  const shaft = named(D2.uniques, 'Shaftstop');
  assert.deepEqual(
    ITEMS.defense(base(shaft.code), shaft.def, { raised: true, ethereal: false, clvl: 1 }),
    [599, 684],
  ); // original sheet: 599-684
});

test('affix levels', () => {
  assert.equal(ITEMS.affixLevel(base('amu'), 90), 90);
  assert.equal(ITEMS.affixLevel(base('ci3'), 85), 99); // Diadem: magic level 18
  assert.equal(ITEMS.affixLevel(base('cm3'), 50), 50);
  assert.equal(ITEMS.affixLevel(base('uar'), 85), 71); // Sacred Armor: 2 x 85 - 99
  assert.equal(ITEMS.craftedLevel(93, 80), 86);
});

test('grand charm skillers need item level 50', () => {
  const skiller = prefixes.find((a) => a.name === "Harpoonist's" && a.on.includes('lcha'));
  assert.equal(ITEMS.lowestItemLevel(skiller, base('cm3')), 50);
});

test('+2 class skills need affix level 90, which circlets reach early', () => {
  const two = prefixes.filter(
    (a) => /\+2 to \w+ Skill Levels/.test(a.text) && ITEMS.fits(a, base('ci1'), 'rare'),
  );
  assert.equal(two.length, 8); // one per class, Warlock included
  assert.ok(two.every((a) => ITEMS.lowestItemLevel(a, base('ci1')) === 82)); // original sheet: gamble at level 87, five above
  assert.ok(two.every((a) => ITEMS.lowestItemLevel(a, base('amu')) === 90)); // original sheet: Amulets 90
});

// Worked examples from the ring guides on diablo2.io (same text on the Blizzard forum), europebattle.net and Traderie.
for (const [label, rule, ring, points] of [
  ['diablo2.io', 'thirds', { fcr: 10, ar: 120, str: 15, life: 20, cold: 18, light: 27 }, 5],
  ['europebattle', 'thirds', { fcr: 10, ar: 115, str: 5, dex: 14, light: 16, fire: 12 }, 4],
  ['Traderie cover', 'traderie', { ar: 99, str: 5, life: 13, rep: 5, mana: 64, cold: 30 }, 3.5],
  ['Traderie ring 1', 'traderie', { mana: 3, ar: 101, fire: 27, str: 19, ll: 8, ml: 5 }, 3.5],
  [
    'Traderie ring 1 without leech',
    'thirds',
    { mana: 3, ar: 101, fire: 27, str: 19, ll: 8, ml: 5 },
    3,
  ],
  ['Traderie ring 2', 'traderie', { mana: 46, fire: 18, ml: 6, fcr: 10 }, 2],
  ['Traderie ring 3', 'traderie', { life: 38, ar: 117, fire: 36, str: 7, all: 8, fcr: 10 }, 5.5],
  [
    'ring 3 as the game shows it',
    'thirds',
    { life: 38, ar: 117, fire: 36, cold: 8, light: 8, poison: 8, str: 7, fcr: 10 },
    5.5,
  ],
  ['perfect', 'thirds', { fcr: 10, str: 20, life: 40, mana: 90, all: 11, light: 30 }, 6],
])
  test(`ring points: ${label}`, () =>
    assert.equal(ITEMS.ringScore(ring, D2.ring.stats, { rule }).total, points));

test('the original table has a point and half a point from these rolls on', () => {
  // Read from the picture of the table that the user supplied.
  for (const [key, one, half] of [
    ['str', 13, 7],
    ['dex', 10, 5],
    ['life', 26, 13],
    ['mana', 59, 30],
    ['ar', 100, 80],
    ['rep', 6, 3],
    ['all', 7, 4],
    ['min', 6, 3],
    ['light', 20, 10],
  ]) {
    const points = (value) => ITEMS.ringScore({ [key]: value }, D2.ring.stats).total;
    assert.deepEqual([half - 1, half, one - 1, one].map(points), [0, 0.5, 0.5, 1], key);
  }
  assert.equal(ITEMS.ringScore({ fcr: 10, ll: 8, ml: 6 }, D2.ring.stats).total, 1);
});

test('7 to 13 Strength is half a point under the 66% rule (diablo2.io guide)', () => {
  const points = (str) => ITEMS.ringScore({ str }, D2.ring.stats, { rule: 'thirds' }).total;
  assert.deepEqual([6, 7, 13, 14].map(points), [0, 0.5, 0.5, 1]);
});

test('ring maximums and required levels match the affix data and real rings', () => {
  const rin = base('rin');
  const req = (ring) =>
    Math.max(
      ...ITEMS.ringAffixes(ITEMS.ringScore(ring, D2.ring.stats).lines, prefixes, suffixes, rin).map(
        (t) => t.req,
      ),
    );
  // Required levels as shown on the three rings pictured in the Traderie guide.
  assert.equal(req({ ar: 99, str: 5, life: 13, rep: 5, mana: 64, cold: 30 }), 29);
  assert.equal(req({ mana: 3, ar: 101, fire: 27, str: 19, ll: 8, ml: 5 }), 66);
  assert.equal(req({ life: 38, ar: 117, fire: 36, str: 7, all: 8, fcr: 10 }), 60);
  for (const s of D2.ring.stats) {
    const at = (value) => ITEMS.ringAffixes([{ ...s, value }], prefixes, suffixes, rin)[0];
    assert.ok(at(s.max) && !at(s.max + 1), s.key);
  }
});

test('splits add up to 1', () => {
  for (const quality of ['magic', 'rare', 'crafted'])
    for (const ilvl of [10, 40, 60, 80])
      assert.ok(
        Math.abs(
          ITEMS.splits({
            quality,
            base: base('amu'),
            ilvl,
            prefixGroups: 20,
            suffixGroups: 20,
          }).reduce((n, s) => n + s[2], 0) - 1,
        ) < 1e-12,
      );
});

// Follow item-drop-spec.md sections 11.5 to 11.7 literally and count.
function simulate({ base: b, quality, ilvl, chosen }, rounds) {
  let seed = 12345;
  const rand = () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const alvl = ITEMS.affixLevel(b, ilvl);
  const open = [prefixes, suffixes].map((l) =>
    l.filter((a) => ITEMS.fits(a, b, quality) && ITEMS.inRange(a, alvl)),
  );
  const pick = (side, item) => {
    const rows = open[side].filter((a) => !item.some((x) => x.group === a.group));
    if (!rows.length) return null;
    let r = rand() * rows.reduce((n, a) => n + ITEMS.weight(a, b), 0);
    return rows.find((a) => (r -= ITEMS.weight(a, b)) < 0) || rows.at(-1);
  };
  const groups = [
    ...new Set([...prefixes, ...suffixes].filter((a) => chosen.has(a.id)).map((a) => a.group)),
  ];
  const magicItem = () => {
    const item = [];
    if (rand() < 0.5) item.push(pick(0, item));
    if (!item.length || rand() < 0.5) item.push(pick(1, item));
    return item;
  };
  /** A coin picks the side, until one side has three affixes. */
  const nextSide = (counts) => {
    if (counts[0] === 3) return 1;
    if (counts[1] === 3) return 0;
    return rand() < 0.5 ? 1 : 0;
  };
  const longItem = () => {
    const item = [];
    const counts = [0, 0];
    const total = quality === 'crafted' ? 4 : [3, 4, 4, 5, 5, 5, 6, 6][Math.floor(rand() * 8)];
    for (let i = 0; i < total; i++) {
      const side = nextSide(counts);
      const affix = pick(side, item);
      if (affix) {
        item.push(affix);
        counts[side]++;
      }
    }
    return item;
  };
  let hits = 0;
  for (let n = 0; n < rounds; n++) {
    const item = quality === 'magic' ? magicItem() : longItem();
    if (groups.every((g) => item.some((a) => a.group === g && chosen.has(a.id)))) hits++;
  }
  return hits / rounds;
}

for (const [label, code, quality, ilvl, wanted] of [
  ['magic amulet, 10 FCR', 'amu', 'magic', 90, [/^\+10% Faster Cast Rate$/]],
  ['rare ring, FCR and life', 'rin', 'rare', 80, [/Faster Cast Rate/, /to Life$/]],
  [
    'rare circlet (level-weighted), +2 class skills',
    'ci3',
    'rare',
    90,
    [/\+2 to \w+ Skill Levels/],
  ],
  [
    'crafted amulet, class skills and strength',
    'amu',
    'crafted',
    90,
    [/to \w+ Skill Levels/, /to Strength$/],
  ],
  ['magic grand charm, any skiller', 'cm3', 'magic', 60, [/\+1 to .* Skills/]],
]) {
  test(`exact odds match a simulation: ${label}`, () => {
    const b = base(code),
      alvl = ITEMS.affixLevel(b, ilvl);
    const chosen = new Set(
      [...prefixes, ...suffixes]
        .filter(
          (a) =>
            ITEMS.fits(a, b, quality) &&
            ITEMS.inRange(a, alvl) &&
            wanted.some((w) => w.test(a.text)),
        )
        .map((a) => a.id),
    );
    assert.ok(chosen.size);
    const exact = ITEMS.chance({ base: b, quality, ilvl, prefixes, suffixes, chosen });
    const rounds = 60000,
      seen = simulate({ base: b, quality, ilvl, chosen }, rounds);
    const error = Math.sqrt((exact * (1 - exact)) / rounds);
    assert.ok(exact > 0 && Math.abs(exact - seen) < 4 * error, `exact ${exact}, simulated ${seen}`);
  });
}

test('every valuable charm names affixes that its size can have', () => {
  for (const charm of D2.valuableCharms) {
    const size = base(charm.base);
    if (charm.prefix) assert.ok(ITEMS.bestAffix(prefixes, charm.prefix, size), charm.name);
    assert.ok(ITEMS.bestAffix(suffixes, charm.suffix, size), charm.name);
  }
});

test('the best life on a grand charm is 45, because the 50 tier needs affix level 110', () => {
  assert.equal(ITEMS.bestAffix(suffixes, 'of Vita', base('cm3')).text, '+[41-45] to Life');
});

test('Larzuk gives a socket count only at some item levels', () => {
  assert.deepEqual(
    ITEMS.larzukLevels(
      D2.bases.find((b) => b.name === 'Crystal Sword'),
      4,
    ),
    [26, 40],
  );
  assert.deepEqual(
    ITEMS.larzukLevels(
      D2.bases.find((b) => b.name === 'Monarch'),
      4,
    ),
    [72, 99],
  );
  assert.equal(
    ITEMS.larzukLevels(
      D2.bases.find((b) => b.name === 'Phase Blade'),
      5,
    ),
    null,
  );
});

test('Magic Find counts for less the more there is', () => {
  assert.equal(ITEMS.effectiveMagicFind(10, 250), 10);
  assert.deepEqual(
    [250, 500, 600].map((limit) => ITEMS.effectiveMagicFind(300, limit)),
    [136, 187, 200],
  );
});

test('every runeword base can hold its runewords', () => {
  for (const { base: name, sockets, words } of D2.runewordBases) {
    const item = named(D2.bases, name);
    assert.ok(item.sockets[2] >= sockets, name);
    for (const word of words) assert.equal(named(D2.runewords, word).runes.length, sockets, word);
  }
});

test('a ring takes three suffixes and three prefixes, then its other stats close', () => {
  const { stats } = D2.ring;
  const full = (ring) => ITEMS.ringFullStats(ring, stats);
  const possible = (ring) => ITEMS.ringIsPossible(ITEMS.ringScore(ring, stats));
  const back = { fcr: 10, str: 20, life: 40 };
  const front = { mana: 90, ar: 120, fire: 30 };
  assert.deepEqual(full({ fcr: 10, str: 20 }), []);
  assert.deepEqual(full(back), ['dex', 'rep', 'min', 'll', 'ml']);
  assert.deepEqual(full(front), ['all', 'cold', 'light', 'poison']);
  // 8 fire can be the first of four that All Resistances adds.
  assert.deepEqual(full({ ...front, fire: 8 }), ['all']);
  assert.ok(possible({ ...back, ...front }));
  assert.equal(ITEMS.ringScore({ ...back, ...front }, stats).total, 6);
  assert.ok(!possible({ ...back, dex: 15 }));
  assert.ok(!possible({ ...front, cold: 30 }));
});

test('All Resistances shown as four single ones is one prefix', () => {
  const { stats } = D2.ring;
  const ring = { mana: 90, fire: 36, cold: 8, light: 8 };
  assert.ok(!ITEMS.ringFullStats(ring, stats).includes('poison'));
  assert.ok(ITEMS.ringIsPossible(ITEMS.ringScore({ ...ring, poison: 8 }, stats)));
  const four = { mana: 90, ar: 120, fire: 30, cold: 30 };
  assert.ok(ITEMS.ringFullStats({ ...four, light: 30 }, stats).includes('poison'));
});

test('Attack Rating above 120 takes a suffix as well', () => {
  const { stats } = D2.ring;
  assert.equal(ITEMS.ringScore({ ar: 150 }, stats).suffixes, 1);
  assert.ok(ITEMS.ringIsPossible(ITEMS.ringScore({ ar: 150, fcr: 10, str: 20 }, stats)));
  assert.ok(!ITEMS.ringIsPossible(ITEMS.ringScore({ ar: 150, fcr: 10, str: 20, life: 40 }, stats)));
  assert.ok(!ITEMS.ringIsPossible(ITEMS.ringScore({ ar: 151 }, stats)));
});

test('the ring stats of one side never exclude each other', () => {
  const rin = base('rin');
  for (const side of ['prefix', 'suffix']) {
    const groups = D2.ring.stats
      .filter((s) => s.side === side)
      .map((s) => {
        const list = side === 'prefix' ? prefixes : suffixes;
        const own = list.filter(
          (a) =>
            ITEMS.fits(a, rin, 'rare') && new RegExp(s.affix).test(a.text) && !a.text.includes(','),
        );
        assert.equal(new Set(own.map((a) => a.group)).size, 1, s.key);
        return own[0].group;
      });
    assert.equal(new Set(groups).size, groups.length, side);
  }
});

test('a minimum value counts only the rolls that reach it', () => {
  const setup = { base: base('rin'), quality: 'rare', ilvl: 90, prefixes, suffixes };
  const life = suffixes.find(
    (a) => a.text === '+[31-40] to Life' && ITEMS.fits(a, setup.base, 'rare'),
  );
  assert.ok(life);
  const chosen = new Set([life.id]);
  const at = (value) =>
    ITEMS.chance({ ...setup, chosen, least: { [ITEMS.groupKey(life)]: value } });
  const any = ITEMS.chance({ ...setup, chosen });
  assert.equal(at(31), any);
  // 36 to 40 is half of the ten values, and 40 is one of them.
  assert.ok(Math.abs(at(36) / any - 0.5) < 1e-9);
  assert.ok(Math.abs(at(40) / any - 0.1) < 1e-9);
  assert.equal(at(41), 0);
});

test('only affixes with one number have a range', () => {
  const range = (text) => ITEMS.rollRange({ text });
  assert.deepEqual(range('Cold Resist +[21-30]%'), [21, 30]);
  assert.deepEqual(range('+10% Faster Cast Rate'), [10, 10]);
  assert.equal(range('Adds 1-[27-58] Lightning Damage'), null);
  assert.equal(range('Hit Blinds Target'), null);
});

// Follow item-drop-spec.md section 11.8 literally and count.
function simulateStaffMods({ fitting, ilvl, wanted }, rounds) {
  let seed = 99;
  const roll = (n) => {
    seed = (Math.imul(seed, 1103515245) + 12345) & 0x7fffffff;
    return Math.floor(((seed >>> 8) / 0x800000) * n);
  };
  const firstOver = (value, steps) => steps.find(([from]) => value >= from)[1];
  const middle = firstOver(ilvl, [
    [37, 5],
    [25, 4],
    [19, 3],
    [12, 2],
    [0, 1],
  ]);
  const draw = (known) => {
    const steps = [
      [81, 1],
      [31, 0],
      [11, -1],
      [0, -2],
    ];
    const tier = Math.max(1, middle + firstOver(roll(100), steps));
    let skill;
    for (let i = 0; i < 6; i++) {
      skill = 5 * (tier - 1) + roll(5);
      if (fitting[skill] && !known.includes(skill)) return [skill, true];
    }
    return [skill, false];
  };
  const bonuses = [
    [90, 3],
    [60, 2],
    [0, 1],
  ];
  let hits = 0;
  for (let n = 0; n < rounds; n++) {
    const count = firstOver(roll(100), [
      [91, 3],
      [71, 2],
      [31, 1],
      [0, 0],
    ]);
    const known = [];
    const item = new Map();
    for (let i = 0; i < count; i++) {
      const [skill, counted] = draw(known);
      if (counted) known.push(skill);
      item.set(skill, firstOver(roll(100), bonuses));
    }
    if (wanted.every(([skill, least]) => (item.get(skill) || 0) >= least)) hits++;
  }
  return hits / rounds;
}

for (const [type, ilvl, wanted] of [
  ['wand', 85, [['Bone Spear', 1]]],
  [
    'wand',
    85,
    [
      ['Bone Spear', 1],
      ['Bone Spirit', 1],
    ],
  ],
  ['phlm', 85, [['Battle Orders', 2]]],
  ['orb', 20, [['Fire Ball', 1]]],
])
  test(`staff mods follow the rule: ${type}, level ${ilvl}, ${wanted.join(' and ')}`, () => {
    const { skills } = D2.staffMods.find((t) => t.type === type);
    const place = (name) => skills.findIndex(([known]) => known === name);
    const setup = {
      fitting: skills.map(([, fits]) => Boolean(fits)),
      ilvl,
      wanted: wanted.map(([name, least]) => [place(name), least]),
    };
    const exact = ITEMS.staffChance(setup);
    const rounds = 400000;
    const spread = Math.sqrt((exact * (1 - exact)) / rounds);
    assert.ok(exact > 0);
    assert.ok(Math.abs(simulateStaffMods(setup, rounds) - exact) < 4 * spread, `${exact}`);
  });

test('level 30 skills need item level 37, and some skills never fit', () => {
  const chance = (type, name, ilvl) => {
    const { skills } = D2.staffMods.find((t) => t.type === type);
    const fitting = skills.map(([, fits]) => Boolean(fits));
    return ITEMS.staffChance({
      fitting,
      ilvl,
      wanted: [[skills.findIndex(([n]) => n === name), 1]],
    });
  };
  assert.equal(chance('orb', 'Frozen Orb', 36), 0);
  assert.ok(chance('orb', 'Frozen Orb', 37) > 0);
  assert.ok(!D2.staffMods.find((t) => t.type === 'scep').skills.find(([n]) => n === 'Smite')[1]);
});
