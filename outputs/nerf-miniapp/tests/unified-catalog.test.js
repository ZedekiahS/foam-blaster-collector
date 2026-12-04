'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { models, meta, getModel, getBrandModels } = require('../miniprogram/data/unified-catalog');
const { filterModels } = require('../miniprogram/core/catalog');

test('三品牌归并目录数量与默认软弹范围一致', () => {
  assert.equal(meta.models, 905);
  assert.equal(meta.variants, 1199);
  assert.deepEqual(
    Object.fromEntries(Object.entries(meta.byBrand).map(([id, value]) => [id, [value.models, value.variants, value.mainModels, value.mainVariants]])),
    { nerf: [731, 853, 731, 853], 'dart-zone': [102, 179, 102, 179], xshot: [72, 167, 64, 155] }
  );
  assert.equal(models.filter(model => model.projectileKind !== 'gel').length, 897);
  assert.equal(models.filter(model => model.brandId === 'xshot' && model.projectileKind === 'gel').length, 8);
});

test('型号与版本 ID 唯一，来源和版本关系可追溯', () => {
  const modelIds = models.map(model => model.id);
  const variantIds = models.flatMap(model => model.variants.map(variant => variant.id));
  assert.equal(new Set(modelIds).size, modelIds.length);
  assert.equal(new Set(variantIds).size, variantIds.length);
  assert.ok(models.every(model => model.variants.length > 0));
  assert.ok(models.filter(model => model.brandId !== 'nerf').every(model => model.sources.length > 0 || model.variants.some(variant => variant.sources.length > 0)));
  assert.equal(getModel('stryfe').brandId, 'nerf');
  assert.equal(getBrandModels('dart-zone').length, 102);
  assert.equal(getBrandModels('xshot').length, 72);
});

test('未分类英文内部值不会暴露到界面', () => {
  assert.ok(models.every(model => String(model.series).toLowerCase() !== 'unclassified'));
  assert.ok(models.some(model => model.series === '早期／系列待核'));
});

test('Regenerator 按版本与配色记录，不把未核市场写成全球版', () => {
  const model = getModel('xshot-xshot-regenerator');
  assert.ok(model);
  assert.equal(model.variants.length, 3);
  assert.deepEqual(model.variants.map(variant => variant.year), [2017, 2019, null]);
  assert.deepEqual(model.variants.map(variant => variant.type), ['original', 'licensed-series-version', 'current-series-version']);
  assert.ok(model.variants.every(variant => variant.regionLabel === '发行市场待核'));
  assert.ok(model.variants.every(variant => !/global|全球/i.test(variant.regionLabel)));
  assert.ok(model.variants.every(variant => variant.regionNote));
  assert.match(model.variants[0].regionNote, /中国大陆|配色/);
});

test('已核实的国内名称保留英文名、货号和名称来源', () => {
  const pinpoint = getModel('nerf-dir-pinpoint-91668');
  assert.equal(pinpoint.name, '准星');
  assert.equal(pinpoint.englishName, 'Pinpoint');
  assert.equal(pinpoint.localizedName.regionalProductCode, 'F8622');
  assert.equal(pinpoint.localizedName.sourceTier, 'regulator-cn');
  const flux = getModel('xshot-xshot-flux');
  assert.equal(flux.name, '能量者');
  assert.equal(flux.englishName, 'Flux');
  assert.equal(flux.localizedName.sourceTier, 'authorized-retail');
  assert.equal(getModel('nerf-dir-bumblebee-91127').name, '变形金刚大黄蜂');
  assert.equal(getModel('nerf-dir-two-79263').name, '极光2号');
  assert.equal(getModel('nerf-dir-strike-89020').name, '雷霆');
  assert.deepEqual(getModel('nerf-dir-agility-91661').localizedName.productCodeConflict,
    { catalogue: 'F8629', mainlandSource: 'F8630' });
  assert.equal(getModel('stryfe').name, 'Stryfe');
});

test('中文名、英文名和国内货号都可搜索', () => {
  assert.deepEqual(filterModels(models, { q: '雪狐狙击手' }, []).map(model => model.id), ['nerf-dir-arctic-zerostriker-91998']);
  assert.deepEqual(filterModels(models, { q: 'Arctic Zerostriker' }, []).map(model => model.id), ['nerf-dir-arctic-zerostriker-91998']);
  assert.deepEqual(filterModels(models, { q: 'F8622' }, []).map(model => model.id), ['nerf-dir-pinpoint-91668']);
});

test('图鉴按已核实结构、兼容弹种和多市场发行数据筛选', () => {
  const { filterBrandModels } = require('../miniprogram/core/multibrand-catalog');
  const by = (brand, filters) => filterBrandModels(models, brand, filters, '');
  assert.ok(by('nerf', { power:'manual', priming:'bolt' }).some(m => m.id === 'nerf-dir-pinpoint-91668'));
  for (const [brand, name] of [['dart-zone','Power Strike 48'], ['xshot','Sidewinder']]) {
    assert.ok(by(brand, { priming:'pump' }).some(m => m.name === name));
  }
  assert.ok(by('nerf', { projectileKind:'arrow' }).some(m => m.name === 'Agent Bow'));
  assert.ok(!by('nerf', { projectileKind:'dart' }).some(m => m.name === 'Agent Bow'));
  const mixed = models.find(m => /Mega Darts.*arrows/i.test(m.ammo));
  for (const kind of ['arrow','dart']) assert.ok(by('nerf', {projectileKind:kind}).includes(mixed));
  const aero = models.find(m => m.name === 'AeroFury');
  assert.ok(by('nerf', {region:'US'}).includes(aero));
  assert.ok(!by('nerf', {region:'unknown'}).includes(aero));
});
