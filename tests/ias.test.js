// Values confirmed by tests/ias-oracle.mjs, except where a comment names another source.
const test = require('node:test');
const assert = require('node:assert/strict');
const IAS = require('../web/ias.js');

const phaseBlade = { name: 'Phase Blade', wsm: -30, wc: '1hs', type: 'swor' };
const bow = { name: 'Grand Matron Bow', wsm: 10, wc: 'bow', type: 'bow', cls: 'ama' };
const thresher = { name: 'Colossus Voulge', wsm: 10, wc: 'stf', type: 'pole' };
const rows = (cfg, vary) =>
  IAS.tables(cfg, vary)[0].rows.map((r) => `${r.value}:${IAS.format(r.hits)}`);

test('Zeal with a Phase Blade', () => {
  assert.deepEqual(rows({ cls: 'pal', skill: 'Zeal', weapon: phaseBlade }), [
    '0:4x6 + 11',
    '8:4x6 + 10',
    '13:4x5 + 10',
    '24:4x5 + 9',
    '54:4x5 + 8',
    '72:4x4 + 8',
  ]);
});
test('Strafe with level 20 Fanaticism', () => {
  assert.equal(
    rows({ cls: 'ama', skill: 'Strafe', weapon: bow, buffs: { fanaticism: 20 } }).at(-1),
    '46:4 + 3x2 + 6',
  );
});
test('Act 2 mercenary Jab', () => {
  assert.equal(rows({ cls: 'a2', skill: 'Jab', weapon: thresher })[0], '0:16');
});
test('varying Fanaticism gives the same speed as fixing it', () => {
  const cfg = { cls: 'pal', skill: 'Zeal', weapon: phaseBlade };
  const at = IAS.tables(cfg, 'fanaticism')[0].rows.findLast((r) => r.value <= 9).hits;
  assert.deepEqual(at, IAS.tables({ ...cfg, buffs: { fanaticism: 9 } })[0].now);
});
test('the Amazon start frame does not apply in wereform (D2MOO UNITS_GetFrameBonus)', () => {
  assert.equal(rows({ cls: 'ama', form: 'bear', skill: 'Attack', weapon: IAS.UNARMED })[0], '0:13');
});
