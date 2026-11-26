const test = require('node:test');
const assert = require('node:assert/strict');
const { researchModels: models, facets, getModel } = require('../miniprogram/data/catalog');
const { filterModels } = require('../miniprogram/core/catalog');

const ids = (result) => result.map((model) => model.id);
const synthetic = {
  id: 'synthetic', name: '组合发射器', series: 'test', summary: '', ammo: 'mixed',
  variants: [{ id: 'cn-grey', name: '甲', region: 'CN', trigger: 'grey' },
    { id: 'us-orange', name: '乙', region: 'US', trigger: 'orange' }],
  units: [
    { id: 'upper', name: '主发射器', modes: [
      { id: 'single', name: '单发', power: 'electric', priming: 'motor', feed: 'detachable_mag', loading: 'magazine', firing: 'semi_auto', projectiles: 'one', ammo: 'Elite darts', features: ['feature-a'] },
      { id: 'burst', name: '点射', power: 'electric', priming: 'motor', feed: 'detachable_mag', loading: 'magazine', firing: 'burst', projectiles: 'one', ammo: 'Elite darts', features: ['feature-b'] }
    ] },
    { id: 'lower', name: '下挂发射器', modes: [
      { id: 'manual', name: '三枚齐射', power: 'manual', priming: 'pump', feed: 'shell_chamber', loading: 'breech_shell', firing: 'manual_trigger', projectiles: 'three', ammo: 'Rival rounds', features: ['shells', 'multi_shot'] }
    ] }
  ]
};

test('all 14 research records remain drafts with no asserted official images or mainland variant', () => {
  assert.equal(models.length, 12);
  const variants = models.flatMap((model) => model.variants);
  assert.equal(variants.length, 14);
  assert.equal(new Set(variants.map((v) => v.id)).size, 14);
  variants.forEach((variant) => {
    assert.equal(variant.status, 'draft');
    assert.equal(variant.ratingEligible, false);
    assert.deepEqual(variant.images, []);
    assert.notEqual(variant.region, 'CN');
  });
  assert.equal(getModel('shockwave').variants[0].region, null);
  assert.equal(getModel('not-present'), null);
});

test('all requested facet categories are available and empty selections preserve the catalogue', () => {
  assert.deepEqual(facets.map((facet) => facet.key), [
    'series', 'ammo', 'power', 'priming', 'feed', 'loading', 'firing', 'projectiles', 'features', 'region', 'trigger', 'year'
  ]);
  const empty = Object.fromEntries(facets.map((facet) => [facet.key, facet.key === 'features' ? [] : '']));
  assert.deepEqual(ids(filterModels(models, empty)), ids(models));
});

test('taxonomy retains mainland China and play styles beyond the twelve samples', () => {
  const values = (key) => facets.find((facet) => facet.key === key).options.map((option) => option.value);
  assert.ok(values('region').includes('CN'));
  ['hammer', 'lever', 'pull_handle', 'trigger_prime', 'bow_draw', 'air_pump'].forEach((value) => {
    assert.ok(values('priming').includes(value));
  });
  ['indexing_clip', 'belt', 'hopper'].forEach((value) => assert.ok(values('feed').includes(value)));
  ['loading_port', 'bulk', 'belt_load'].forEach((value) => assert.ok(values('loading').includes(value)));
  assert.deepEqual(ids(filterModels(models, { feed: 'hopper' })), []);
});

test('release year ranges use the model first-release year while region and trigger share one variant', () => {
  assert.deepEqual(ids(filterModels(models, { year: '2020s' })), ['shockwave','saturn','sprinter','boom-dozer']);
  assert.equal(filterModels(models, { year: 'unknown' }).length, 0);
  const model = Object.assign({}, synthetic, { releaseYear: 2019, variants: [
    { id: 'old-cn', name: '早期资料', region: 'CN', trigger: 'grey', year: 2009 },
    { id: 'middle-us', name: '中期资料', region: 'US', trigger: 'orange', year: 2010 },
    { id: 'last-au', name: '后期资料', region: 'AU', trigger: 'grey', year: 2019 },
    { id: 'new-au', name: '近期资料', region: 'AU', trigger: 'orange', year: 2020 }
  ] });
  assert.deepEqual(ids(filterModels([model], { year: 'before2010', region: 'CN' })), []);
  assert.deepEqual(ids(filterModels([model], { year: '2010s', region: 'US' })), ['synthetic']);
  assert.deepEqual(ids(filterModels([model], { year: '2010s', region: 'AU', trigger: 'grey' })), ['synthetic']);
  assert.deepEqual(ids(filterModels([model], { year: '2020s', region: 'CN' })), []);
  assert.deepEqual(ids(filterModels([model], { year: '2020s', region: 'AU', trigger: 'grey' })), []);
});

test('Chinese aliases, English names and product codes are searchable', () => {
  assert.deepEqual(ids(filterModels(models, { q: 'Shockwave' })), ['shockwave']);
  assert.deepEqual(ids(filterModels(models, { q: '震荡波 E9531' })), ['shockwave']);
  assert.deepEqual(ids(filterModels(models, { q: 'Rival 球弹' })), ['saturn']);
  assert.deepEqual(ids(filterModels(models, { q: '  ｓｔｒｙｆｅ  ' })), ['stryfe']);
});

test('region and trigger must be found on the same variant', () => {
  assert.deepEqual(ids(filterModels(models, { region: 'AU', trigger: 'grey' })), ['retaliator']);
  assert.deepEqual(ids(filterModels(models, { region: 'US', trigger: 'grey' })), []);
  assert.deepEqual(ids(filterModels([synthetic], { region: 'CN', trigger: 'orange' })), []);
  assert.deepEqual(ids(filterModels(models, { q: '灰扳机', region: 'US' })), []);
});

test('mechanics cannot be combined across firing units', () => {
  assert.deepEqual(ids(filterModels([synthetic], { power: 'electric', projectiles: 'three' })), []);
  assert.deepEqual(ids(filterModels([synthetic], { ammo: 'Rival rounds', feed: 'detachable_mag' })), []);
  assert.deepEqual(ids(filterModels([synthetic], { power: 'manual', projectiles: 'three', features: ['shells'] })), ['synthetic']);
});

test('multiple features use AND within a single mode, not across modes', () => {
  assert.deepEqual(ids(filterModels([synthetic], { features: ['feature-a', 'feature-b'] })), []);
  assert.deepEqual(ids(filterModels([synthetic], { firing: 'burst', features: ['feature-a'] })), []);
  assert.deepEqual(ids(filterModels([synthetic], { firing: 'burst', features: ['feature-b'] })), ['synthetic']);
  assert.deepEqual(ids(filterModels(models, { features: ['shells', 'ejection'] })), ['trilogy']);
});

test('Slam-fire stays manual and the single-dart mode does not inherit a multi-dart feature', () => {
  assert.deepEqual(ids(filterModels(models, { firing: 'full_auto', features: ['slam_fire'] })), []);
  assert.deepEqual(ids(filterModels(models, { projectiles: 'one', features: ['multi_shot'] })), []);
  assert.deepEqual(ids(filterModels(models, { projectiles: 'two', features: ['slam_fire'] })), ['rough-cut']);
  assert.deepEqual(ids(filterModels(models, { features: ['double_barrel'] })), ['barrel-break']);
});

test('unknown fields fulfil only the pending-evidence facet', () => {
  assert.equal(filterModels(models, { region: 'unknown' }).length, 10);
  assert.deepEqual(ids(filterModels(models, { q: 'Saturn', feed: 'unknown' })), ['saturn']);
  assert.deepEqual(ids(filterModels(models, { q: 'Saturn', feed: 'integral_mag' })), []);
  assert.deepEqual(ids(filterModels(models, { region: 'CN' })), []);
});

test('collection ownership is model-level, quantity-independent and supports unknown variants', () => {
  const items = [
    { modelId: 'retaliator', variantId: null, quantity: 2 },
    { modelId: 'shockwave', variantId: null, quantity: 0, wanted: true },
    { modelId: 'stryfe', variantId: 'stryfe-blue', quantity: 0 }
  ];
  assert.deepEqual(ids(filterModels(models, { collection: 'owned' }, items)), ['retaliator']);
  assert.deepEqual(ids(filterModels(models, { collection: 'wanted' }, items)), ['shockwave']);
  assert.equal(filterModels(models, { collection: 'missing' }, items).length, 11);
  assert.equal(filterModels(models, { collection: 'all' }, items).length, 12);
});

test('owned and wanted with variant facets require a matching identified collection record', () => {
  const uncertain = [{ modelId: 'retaliator', variantId: null, quantity: 2, wanted: true }];
  assert.deepEqual(ids(filterModels(models, { collection: 'owned', region: 'AU' }, uncertain)), []);
  assert.deepEqual(ids(filterModels(models, { collection: 'wanted', trigger: 'grey' }, uncertain)), []);
  assert.deepEqual(ids(filterModels(models, { collection: 'owned', year: 'unknown' }, uncertain)), []);
  const identified = [
    { modelId: 'retaliator', variantId: 'retaliator-us', quantity: 1 },
    { modelId: 'retaliator', variantId: 'retaliator-au', quantity: 0, wanted: true }
  ];
  assert.deepEqual(ids(filterModels(models, { collection: 'owned', region: 'US' }, identified)), ['retaliator']);
  assert.deepEqual(ids(filterModels(models, { collection: 'owned', region: 'AU' }, identified)), []);
  assert.deepEqual(ids(filterModels(models, { collection: 'wanted', region: 'AU', trigger: 'grey' }, identified)), ['retaliator']);
  assert.deepEqual(ids(filterModels(models, { collection: 'wanted', region: 'US' }, identified)), []);
  assert.deepEqual(ids(filterModels(models, { collection: 'missing', region: 'AU' }, identified)), []);
  const wrongModel = [{ modelId: 'another-model', variantId: 'retaliator-au', quantity: 1, wanted: true }];
  assert.deepEqual(ids(filterModels(models, { collection: 'owned', region: 'AU' }, wrongModel)), []);
});

test('filtering does not mutate data, filters, or collection records', () => {
  const input = JSON.parse(JSON.stringify([synthetic]));
  const filters = { features: ['shells'], q: '组合' };
  const items = [{ modelId: 'synthetic', variantId: null, quantity: 1 }];
  const before = JSON.stringify({ input, filters, items });
  assert.equal(filterModels(input, filters, items)[0], input[0]);
  assert.equal(JSON.stringify({ input, filters, items }), before);
});
