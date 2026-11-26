'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { models } = require('../miniprogram/data/unified-catalog');
const { getProductDetails } = require('../miniprogram/data/product-details');
const { batteryLabel, includedBattery, resolveBattery } = require('../../../work/lib/batteries');
const audit = require('../research/battery-data-audit.json');

function battery(id) {
  const model = models.find(item => item.id === id);
  assert.ok(model, id + ' is in the catalog');
  return getProductDetails(model).facts.filter(fact => fact.title === '电池').map(fact => fact.value).join('；');
}

test('MK-3 retains alternative power supplies and keeps XT-60 with LiPo', () => {
  const value = battery('dart-zone-ptt-mk-3');
  assert.match(value, /8 节 AA（5号）/);
  assert.match(value, /或.*LiPo.*XT-60/);
  assert.doesNotMatch(value, /AA[^或]*XT-60/);
});

test('reviewed Rival options retain alkaline size and rechargeable alternative', () => {
  assert.match(battery('nerf-dir-hera-mxvii-1200-53221'), /6 节 C（2号）.*或.*Rival/);
  assert.match(battery('nerf-dir-nemesis-mxvii-10k-49879'), /6 节 D（1号）.*或.*Rival/);
});

test('included battery packs retain recorded chemistry and voltage', () => {
  assert.match(battery('prometheus'), /9\.6 V.*镍氢.*随附/);
  assert.match(battery('nerf-dir-perses-mxix-5000-64699'), /9\.6 V.*镍氢.*随附/);
});

test('multiple groups retain their own purpose and alternative connectors', () => {
  assert.equal(batteryLabel('4 "AA" batteries (motor) and 2 "AAA" batteries (lights)'),
    '4 节 AA（5号）电池 （电机） 和 2 节 AAA（7号）电池 （灯光）');
  assert.equal(batteryLabel('8 "AA" batteries OR Lipo battery (XT-60 connector)'),
    '8 节 AA（5号）电池 或 LiPo 电池 （XT-60 接口）');
  assert.equal(batteryLabel('6 "D" batteries / Rechargeable Battery Pack&#91;1&#93;'),
    '6 节 D（1号）电池 / 可充电电池组');
});

test('battery quantities and chemistry are not guessed for unspecified packs', () => {
  assert.equal(batteryLabel('Rechargeable battery'), '可充电电池');
  assert.equal(includedBattery('1 charger、1 rechargeable lithium-ion battery'), '1 块 可充电锂离子电池（随附）');
  assert.equal(includedBattery('1 charger、rechargeable battery'), '');
  assert.equal(resolveBattery({ units: [] }, {}, {}).value, '');
  assert.equal(resolveBattery({ units: [{ modes: [{ power: 'manual' }] }] }, { b: '2 "AAA" batteries (lights)' }, {}).value,
    '2 节 AAA（7号）电池 （灯光）');
});

test('audit distinguishes checked official facts from source snapshots', () => {
  assert.equal(audit.entries.prometheus.basis, 'official');
  assert.equal(audit.entries['nerf-dir-hera-mxvii-1200-53221'].basis, 'official');
  assert.equal(audit.entries['dart-zone-ptt-mk-3'].basis, 'mixed-official-and-snapshot');
  assert.equal(audit.entries['nerf-dir-perses-mxix-5000-64699'].basis, 'snapshot-reviewed');
  assert.equal(audit.entries['nerf-dir-nemesis-mxvii-10k-49879'].basis, 'snapshot-reviewed');
  assert.ok(audit.entries['dart-zone-ptt-omnia-pro'].value.includes('锂离子'));
  assert.ok(Object.values(audit.entries).filter(entry => entry.raw).every(entry => entry.sources.length));
  for (const model of models) {
    const fact = getProductDetails(model).facts.find(item => item.title === '电池');
    assert.equal(fact ? fact.value : '', audit.entries[model.id].value, model.id);
  }
});
