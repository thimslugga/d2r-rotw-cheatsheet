/*
 * Attack speed engine for Diablo II: Resurrected 3.4.
 *
 * Every hit length comes from the same step: the animation counter advances by
 *   inc = floor(animSpeed * (100 + E) / 100)      E = clamp(SIAS + EIAS - WSM)
 * per frame (25 frames per second) until it passes 256 * frames.
 *   EIAS = floor(120 * IAS / (120 + IAS))
 * The code walks real IAS values upward and records each value where the result changes.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.IAS = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const LIMIT = { min: -85, human: 75, were: 150 };

  // Frames per direction of the normal attack: [A1, A2 when it differs], and the action (hit) frame.
  // Keys: weapon class. hth unarmed, ht1 claw, 1hs/1ht swing/thrust, 2hs two-handed sword,
  // 2ht spear, stf other two-handed, bow, xbw.
  const ATTACK = {
    ama: {
      hth: [[13], 8],
      '1hs': [[16], 10],
      '1ht': [[15], 9],
      '2hs': [[20], 12],
      '2ht': [[18], 11],
      stf: [[20], 12],
      bow: [[14], 6],
      xbw: [[20], 9],
      throw: 16,
    },
    ass: {
      hth: [[11, 12], 6],
      ht1: [[11, 12], 6],
      '1hs': [[15], 7],
      '1ht': [[15], 7],
      '2hs': [[23], 11],
      '2ht': [[23], 10],
      stf: [[19], 9],
      bow: [[16], 7],
      xbw: [[21], 10],
      throw: 16,
    },
    bar: {
      hth: [[12], 6],
      '1hs': [[16], 7],
      '1ht': [[16], 7],
      '2hs': [[18], 8],
      '2ht': [[19], 9],
      stf: [[19], 9],
      bow: [[15], 7],
      xbw: [[20], 10],
      throw: 16,
    },
    dru: {
      hth: [[16], 8],
      '1hs': [[19], 9],
      '1ht': [[19], 8],
      '2hs': [[21], 10],
      '2ht': [[23], 9],
      stf: [[17], 9],
      bow: [[16], 8],
      xbw: [[20], 10],
      throw: 18,
    },
    nec: {
      hth: [[15], 8],
      '1hs': [[19], 9],
      '1ht': [[19], 9],
      '2hs': [[23], 11],
      '2ht': [[24], 10],
      stf: [[20], 11],
      bow: [[18], 9],
      xbw: [[20], 11],
      throw: 20,
    },
    pal: {
      hth: [[14], 7],
      '1hs': [[15], 7],
      '1ht': [[17], 8],
      '2hs': [[18, 19], 8],
      '2ht': [[20], 8],
      stf: [[18], 9],
      bow: [[16], 8],
      xbw: [[20], 10],
      throw: 16,
    },
    sor: {
      hth: [[16], 9],
      '1hs': [[20], 12],
      '1ht': [[19], 11],
      '2hs': [[24], 14],
      '2ht': [[23], 13],
      stf: [[18], 11],
      bow: [[17], 9],
      xbw: [[20], 11],
      throw: 20,
    },
    war: {
      hth: [[16], 9],
      '1hs': [[16], 9],
      '1ht': [[16], 8],
      '2hs': [[19], 11],
      '2ht': [[21, 23], 11],
      stf: [[17], 10],
      bow: [[17], 11],
      xbw: [[18], 10],
      throw: 20,
    },
    a1: { bow: [[15]] },
    a2: { '1ht': [[16]], '2ht': [[16]], stf: [[16]] },
    a5b: { '1hs': [[16]], '2hs': [[16]] },
    a5f: { '1hs': [[16]] },
  };

  const FORMS = { bear: { attack: 12, neutral: 10 }, wolf: { attack: 13, neutral: 9 } };

  const MARTIAL_CHARGE = ['Fists of Fire', 'Claws of Thunder', 'Blades of Ice'];
  const ROLLBACK = {
    Zeal: { factor: 100, middle: 3 },
    'Dragon Talon': { factor: 100, middle: 1 },
    Fury: { factor: 70, middle: 3, firstLoops: 1 },
    Strafe: { factor: 50, middle: 4, oddEven: true },
    Fend: { factor: 30, middle: 4, oddEven: true },
  };

  const PLAYERS = new Set(['ama', 'ass', 'bar', 'dru', 'nec', 'pal', 'sor', 'war']);
  const isPlayer = (cls) => PLAYERS.has(cls);

  // ---- skill level -> attack speed --------------------------------------

  const curve = (low, high, max) => (level) => {
    if (level <= 0) return 0;
    const v = low + Math.trunc(((high - low) * Math.trunc((110 * level) / (level + 6))) / 100);
    return max === undefined ? v : Math.min(v, max);
  };
  const SKILL_SPEED = {
    fanaticism: curve(10, 40),
    burst: curve(15, 60),
    werewolf: curve(10, 80),
    frenzy: curve(0, 50),
    maul: (l) => (l <= 0 ? 0 : 3 * (Math.trunc(l / 2) + 3)),
    purge: (l) => (l <= 0 ? 0 : Math.min(30, 9 + l)),
    cleave: curve(10, 30),
    mirrored: curve(10, 30),
    holyFreeze: curve(25, 60, 50),
  };

  const eias = (ias) => Math.floor((120 * ias) / (120 + ias));

  // ---- which skills and weapons go together -------------------------------

  /** Werebear comes from Beast on any class; werewolf needs a Druid, or Wolfhowl on a Barbarian. */
  function formsFor(cls) {
    if (!isPlayer(cls)) return ['human'];
    return cls === 'dru' || cls === 'bar' ? ['human', 'bear', 'wolf'] : ['human', 'bear'];
  }

  function skillsFor(cls, form) {
    if (cls === 'a1') return ['Attack'];
    if (cls === 'a2') return ['Attack', 'Jab'];
    if (cls === 'a5b') return ['Attack', 'Bash', 'Stun'];
    if (cls === 'a5f') return ['Attack', 'Frenzy', 'Taunt'];
    if (form === 'wolf')
      return cls === 'dru'
        ? ['Attack', 'Fury', 'Rabies', 'Feral Rage', 'Hunger', 'Kick']
        : ['Attack', 'Feral Rage', 'Kick'];
    if (form === 'bear') return cls === 'dru' ? ['Attack', 'Hunger', 'Kick'] : ['Attack', 'Kick'];
    const own =
      {
        ama: ['Strafe', 'Jab', 'Impale', 'Fend', 'Dodge/Avoid/Evade'],
        ass: [
          'Traps',
          'Dragon Talon',
          'Dragon Tail',
          'Dragon Claw',
          'Tiger Strike',
          'Cobra Strike',
          'Phoenix Strike',
          ...MARTIAL_CHARGE,
          'Whirlwind',
        ],
        bar: [
          'Frenzy',
          'Double Swing',
          'Double Throw',
          'Whirlwind',
          'Concentrate',
          'Berserk',
          'Bash',
          'Stun',
        ],
        pal: ['Zeal', 'Smite', 'Sacrifice', 'Vengeance', 'Conversion'],
        war: ['Cleave', 'Mirrored Blades'],
      }[cls] || [];
    const all = ['Attack', ...own, 'Throw', 'Kick'];
    if (!all.includes('Zeal')) all.push('Zeal');
    return all;
  }

  const UNARMED = { name: 'Unarmed', wsm: 0, wc: 'hth', type: 'none', cls: null };
  const isRanged = (w) => w.wc === 'bow' || w.wc === 'xbw';
  const oneHandCapable = (w) => w.wc === '1hs' || w.wc === '1ht' || w.wc === '2hs';
  const throwable = (w) => w.thrown === true;

  const isMelee = (w) => !isRanged(w);
  const isClaw = (w) => w.wc === 'ht1';
  const isSpearOrJavelin = (w) => w.type === 'jave' || w.type === 'spea';

  // What each mercenary can hold.
  const MERCENARY_WEAPONS = {
    a1: (w) => w.wc === 'bow',
    a2: (w) => ['pole', 'spea', 'jave'].includes(w.type),
    a5b: (w) => w.type === 'swor',
    a5f: (w) => w.type === 'swor' && w.wc === '1hs',
  };
  // The weapons a skill works with. Skills that are not here work with all of them.
  const SKILL_WEAPONS = {
    Throw: throwable,
    'Double Throw': throwable,
    Strafe: isRanged,
    Jab: isSpearOrJavelin,
    Impale: isSpearOrJavelin,
    Fend: isSpearOrJavelin,
    'Dragon Claw': isClaw,
    ...Object.fromEntries(MARTIAL_CHARGE.map((skill) => [skill, isClaw])),
    Frenzy: oneHandCapable,
    'Double Swing': oneHandCapable,
    'Tiger Strike': isMelee,
    'Cobra Strike': isMelee,
    'Phoenix Strike': isMelee,
    Cleave: (w) => w.wc !== 'hth' && isMelee(w),
    'Mirrored Blades': (w) => w.wc !== 'hth',
    Zeal: isMelee,
    Sacrifice: isMelee,
  };

  function canUseOffhand(cls, skill, w) {
    if (cls === 'ass') return isClaw(w);
    return cls === 'bar' && oneHandCapable(w) && (skill !== 'Double Throw' || throwable(w));
  }

  function canUse(cls, skill, w, offhand) {
    if (w.cls && w.cls !== cls && !(cls === 'a1' && w.cls === 'ama')) return false;
    if (MERCENARY_WEAPONS[cls]) return MERCENARY_WEAPONS[cls](w);
    if (offhand) return canUseOffhand(cls, skill, w);
    if (cls === 'ass' && skill === 'Whirlwind') return isClaw(w);
    return SKILL_WEAPONS[skill] ? SKILL_WEAPONS[skill](w) : true;
  }

  const needsOffhand = (skill) =>
    ['Dragon Claw', 'Double Swing', 'Double Throw', 'Frenzy'].includes(skill);

  function allowsOffhand(cls, skill, form, main) {
    if (form && form !== 'human') return false;
    const dual = [
      'Attack',
      'Whirlwind',
      'Frenzy',
      'Double Swing',
      'Double Throw',
      'Dragon Claw',
      'Taunt',
      ...MARTIAL_CHARGE,
    ];
    if (!dual.includes(skill)) return false;
    if (cls === 'ass') return main.wc === 'ht1';
    if (cls === 'bar') return oneHandCapable(main);
    return cls === 'a5f';
  }

  // ---- animation parameters ------------------------------------------------

  function weaponClass(cfg, w) {
    const swordInOneHand =
      cfg.cls === 'bar' &&
      w.wc === '2hs' &&
      (cfg.oneHanded || cfg.offhand || cfg.skill === 'Whirlwind');
    return swordInOneHand ? '1hs' : w.wc;
  }

  function sequenceFrames(cfg, wc) {
    const { skill, cls, offhand } = cfg;
    if (skill === 'Jab' && cls === 'a2') return 14;
    if (skill === 'Jab') return wc === '1ht' ? 18 : 21;
    if (skill === 'Impale') return wc === '1ht' ? 21 : 24;
    if (skill === 'Frenzy' || skill === 'Double Swing') return 17;
    if (skill === 'Double Throw') return 12;
    if (skill === 'Dragon Claw' || MARTIAL_CHARGE.includes(skill)) return offhand ? 16 : 12;
    if (skill === 'Cleave') return { '1hs': 16, '1ht': 16, '2hs': 18, '2ht': 20, stf: 22 }[wc];
    if (skill === 'Mirrored Blades')
      return { '1hs': 16, '1ht': 16, '2hs': 19, '2ht': 21, bow: 18, xbw: 18, stf: 17 }[wc];
    return null;
  }

  function fullFrames(cfg, w) {
    const wc = weaponClass(cfg, w);
    const seq = sequenceFrames(cfg, wc);
    if (seq) return seq;
    switch (cfg.skill) {
      case 'Kick':
        return cfg.cls === 'ass' ? 13 : 12;
      case 'Dodge/Avoid/Evade':
        return 9;
      case 'Throw':
        return ATTACK[cfg.cls].throw;
      case 'Dragon Tail':
      case 'Dragon Talon':
        return 13;
      case 'Smite':
        return 12;
      case 'Traps':
        return 8;
      default:
        return ATTACK[cfg.cls][wc][0][0];
    }
  }

  const actionFrame = (cfg, w) =>
    cfg.skill === 'Dragon Talon' ? 4 : ATTACK[cfg.cls][weaponClass(cfg, w)][1];

  function animSpeed(cfg, w, alternate) {
    if (cfg.skill === 'Traps') return 128;
    if (cfg.cls === 'dru' && cfg.skill === 'Kick' && (w.wc === '1hs' || w.wc === '2hs')) return 224;
    const kickOrSequence = [
      'Dragon Claw',
      'Dragon Tail',
      'Dragon Talon',
      'Kick',
      ...MARTIAL_CHARGE,
    ].includes(cfg.skill);
    if (w.wc !== 'ht1' || kickOrSequence) return 256;
    return alternate && cfg.form === 'human' ? 227 : 208;
  }

  function startFrame(cfg, w) {
    if (cfg.form !== 'human' || (cfg.cls !== 'ama' && cfg.cls !== 'sor')) return 0;
    if (!['Attack', 'Fend', 'Zeal'].includes(cfg.skill)) return 0;
    if (w.wc === 'hth') return 1;
    return isRanged(w) || w.wc === 'ht1' ? 0 : 2;
  }

  // ---- speed modifiers -------------------------------------------------------

  /** Attack speed from the form, the class and the attack itself. Dodging ignores all of it. */
  function attackBuffs(cfg, b) {
    const applies = {
      werewolf: cfg.form === 'wolf',
      maul: cfg.form === 'bear',
      frenzy: cfg.cls === 'bar' || cfg.cls === 'a5f',
      purge: cfg.cls === 'war',
      cleave: cfg.skill === 'Cleave',
      mirrored: cfg.skill === 'Mirrored Blades',
    };
    let s = 0;
    for (const buff in applies) if (applies[buff]) s += SKILL_SPEED[buff](b[buff] || 0);
    if (b.decrepify) s -= 50;
    if (b.lethargy) s -= 50;
    return s;
  }

  const slowedBy = (b) =>
    SKILL_SPEED.holyFreeze(b.holyFreeze || 0) + Math.min(50, b.slow || 0) + (b.chilled ? 50 : 0);

  // Fixed attack speed of some skills.
  const OWN_SPEED = { 'Double Swing': 50, 'Dragon Tail': -40, Impale: 30 };

  function skillSpeed(cfg) {
    const b = cfg.buffs || {};
    let s = SKILL_SPEED.fanaticism(b.fanaticism || 0) + SKILL_SPEED.burst(b.burst || 0);
    if (cfg.skill !== 'Dodge/Avoid/Evade') s += attackBuffs(cfg, b);
    s -= slowedBy(b);
    if (!isPlayer(cfg.cls)) return s;
    if (b.markOfBear) s += 25;
    if (sequenceFrames(cfg, '1ht')) s -= 30;
    return s + (OWN_SPEED[cfg.skill] || 0);
  }

  const sharesWeaponStats = (cfg) =>
    Boolean(cfg.offhand) &&
    (cfg.cls === 'a5f' ||
      ['Dragon Claw', 'Double Swing', 'Double Throw'].includes(cfg.skill) ||
      (cfg.cls === 'bar' && cfg.skill === 'Frenzy'));

  function acceleration(cfg, w, weaponIAS) {
    const sias = skillSpeed(cfg);
    if (cfg.skill === 'Dodge/Avoid/Evade') return sias;
    const gear = cfg.gearIAS || 0;
    if (sharesWeaponStats(cfg)) {
      const wsm = (cfg.weapon.wsm + cfg.offhand.wsm) / 2;
      const item = (eias(gear + (cfg.weaponIAS || 0)) + eias(gear + (cfg.offhandIAS || 0))) / 2;
      return Math.trunc(sias - wsm + item);
    }
    return sias - w.wsm + eias(gear + weaponIAS);
  }

  function increment(cfg, w, speed, accel) {
    if (cfg.form === 'human')
      return Math.floor((speed * (100 + Math.max(LIMIT.min, Math.min(LIMIT.human, accel)))) / 100);
    const e = Math.max(LIMIT.min, Math.min(LIMIT.were, accel));
    const ratio = FORMS[cfg.form].attack / fullFrames(cfg, w);
    return Math.trunc((speed + Math.trunc((speed * e) / 100)) * ratio);
  }

  // ---- hit lengths --------------------------------------------------------------

  function rollbackHits({ first, full, start, inc, rule, middle }) {
    const hits = [Math.ceil((256 * (first - start)) / inc) - (rule.firstLoops || 0)];
    let at = start;
    for (let i = 0; i < middle; i++) {
      at = Math.trunc((Math.trunc((256 * at + inc * hits[i]) / 256) * (100 - rule.factor)) / 100);
      hits.push(Math.ceil((256 * (first - at)) / inc));
    }
    hits.push(Math.ceil((256 * (full - at)) / inc) - 1);
    return hits;
  }

  function hitLengths(cfg, part) {
    const { weapon: w, ias, alternate, middle } = part;
    const inc = increment(cfg, w, animSpeed(cfg, w, alternate), acceleration(cfg, w, ias));
    const start = startFrame(cfg, w);
    const rule = ROLLBACK[cfg.skill];
    if (rule) {
      const were = cfg.form !== 'human';
      const first = were ? 7 : actionFrame(cfg, w);
      const full = were ? 13 : fullFrames(cfg, w);
      return rollbackHits({ first, full, start, inc, rule, middle });
    }
    if (cfg.skill === 'Whirlwind') return [Math.trunc((256 * (actionFrame(cfg, w) - start)) / inc)];
    let frames;
    if (cfg.form !== 'human')
      frames = ['Hunger', 'Rabies'].includes(cfg.skill) ? 10 : FORMS[cfg.form].attack;
    else if (part.offhand) frames = 12;
    else if (alternate) frames = ATTACK[cfg.cls][weaponClass(cfg, w)][0][1];
    else frames = fullFrames(cfg, w);
    const loops = sequenceFrames(cfg, weaponClass(cfg, w)) ? 0 : 1;
    return [Math.ceil((256 * (frames - start)) / inc) - loops];
  }

  /** The separate swing tables a setup has: main hand, second animation, off hand, odd/even volleys. */
  function parts(cfg) {
    const main = { title: '', weapon: cfg.weapon, ias: cfg.weaponIAS || 0 };
    const rule = ROLLBACK[cfg.skill];
    if (rule) {
      if (!rule.oddEven) return [{ ...main, middle: rule.middle }];
      const odd = { ...main, title: 'Odd number of attacks', middle: rule.middle - 1 };
      const even = { ...main, title: 'Even number of attacks', middle: rule.middle };
      return cfg.skill === 'Strafe' && cfg.weapon.wc === 'bow'
        ? [{ ...odd, title: '' }]
        : [even, odd];
    }
    const out = [main];
    const plain = cfg.form === 'human' && cfg.skill === 'Attack' && isPlayer(cfg.cls);
    if (plain && ATTACK[cfg.cls][weaponClass(cfg, cfg.weapon)][0].length > 1) {
      main.title = 'First swing animation';
      out.push({ ...main, title: 'Second swing animation', alternate: true });
    }
    if (cfg.offhand && (plain || cfg.skill === 'Whirlwind')) {
      if (!main.title) main.title = 'Main hand';
      out.push({
        title: 'Off hand',
        weapon: cfg.offhand,
        ias: cfg.offhandIAS || 0,
        offhand: true,
        alternate: plain,
      });
    }
    return out;
  }

  const VARIABLES = {
    gearIAS: { label: 'Gear IAS', max: 350 },
    weaponIAS: { label: 'Main weapon IAS', max: 120 },
    offhandIAS: { label: 'Off-hand IAS', max: 120 },
    fanaticism: { label: 'Fanaticism level', max: 60, buff: true },
    burst: { label: 'Burst of Speed level', max: 60, buff: true },
    werewolf: { label: 'Werewolf level', max: 60, buff: true },
    maul: { label: 'Maul level', max: 60, buff: true },
    frenzy: { label: 'Frenzy level', max: 60, buff: true },
  };

  function withValue(cfg, variable, value) {
    return VARIABLES[variable].buff
      ? { ...cfg, buffs: { ...cfg.buffs, [variable]: value } }
      : { ...cfg, [variable]: value };
  }

  /** Breakpoint tables for one setup. Each row is the lowest value that gives those hit lengths. */
  function tables(cfg, variable = 'gearIAS') {
    const base = { form: 'human', ...cfg };
    return parts(base).map((_, i) => {
      const rows = [];
      let last = null;
      for (let v = 0; v <= VARIABLES[variable].max; v++) {
        const at = withValue(base, variable, v);
        const hits = hitLengths(at, parts(at)[i]);
        const key = hits.join();
        if (key !== last) rows.push({ value: v, hits });
        last = key;
      }
      return { title: parts(base)[i].title, rows, now: hitLengths(base, parts(base)[i]) };
    });
  }

  /** "7" for one swing; "5 + 4x3 + 9" for a series. */
  function format(hits) {
    const runs = [];
    for (const h of hits) {
      const lastRun = runs.at(-1);
      if (lastRun && lastRun[0] === h) lastRun[1]++;
      else runs.push([h, 1]);
    }
    return runs.map(([h, n]) => (n > 1 ? `${n}x${h}` : `${h}`)).join(' + ');
  }

  const perSecond = (hits) => (25 * hits.length) / hits.reduce((a, b) => a + b, 0);

  return {
    tables,
    format,
    perSecond,
    formsFor,
    skillsFor,
    canUse,
    allowsOffhand,
    needsOffhand,
    acceleration,
    skillSpeed,
    SKILL_SPEED,
    VARIABLES,
    UNARMED,
    ATTACK,
    isPlayer,
    eias,
  };
});
