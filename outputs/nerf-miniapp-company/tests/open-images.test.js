const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const manifest = JSON.parse(fs.readFileSync(path.join(root, 'open-image-sources.json'), 'utf8'));
const openImages = require('../miniprogram/data/open-images');
const referenceImages = require('../miniprogram/data/reference-images');
const imageGalleries = require('../miniprogram/data/image-galleries');
const { models } = require('../miniprogram/data/unified-catalog');

test('open image manifest only contains reusable licenses and known models', () => {
  const allowed = /^(CC BY(?:-SA)? \d\.\d|CC0(?: \d\.\d)?|Public domain)$/;
  const modelIds = new Set(models.map(model => model.id));
  assert.equal(manifest.length, 21);
  assert.equal(new Set(manifest.map(item => item.modelId)).size, manifest.length);
  manifest.forEach(item => {
    assert.match(item.license, allowed);
    assert.ok(modelIds.has(item.modelId), 'unknown model ' + item.modelId);
    assert.match(item.sourcePage, /^https:\/\/(?:commons\.wikimedia\.org\/wiki\/File:|www\.flickr\.com\/photos\/[^/]+\/\d+\/$)/);
    assert.match(item.licenseUrl, /^https:\/\//);
    assert.ok(item.creator);
    assert.equal(item.modified, true);
    assert.ok(item.modificationNote);
  });
});

test('open image files are local, compact, attributed, and override unverified references', () => {
  let totalBytes = 0;
  manifest.forEach(item => {
    const file = path.join(root, 'miniprogram', 'assets', 'open', item.fileName);
    assert.ok(fs.existsSync(file), 'missing ' + item.fileName);
    const bytes = fs.statSync(file).size;
    totalBytes += bytes;
    assert.ok(bytes < 50 * 1024, item.fileName + ' should stay below 50 KiB');
    const record = openImages[item.modelId];
    assert.ok(record);
    assert.ok(['licensed', 'public-domain'].includes(record.publicationRights));
    assert.equal(record.credit, item.credit);
    assert.deepEqual(referenceImages[item.modelId], record);
  });
  assert.ok(totalBytes < 400 * 1024, 'open image batch should stay below 400 KiB');
  assert.equal(referenceImages.shockwave.publicationRights, 'licensed');
  assert.equal(referenceImages.longshot.publicationRights, 'public-domain');
  assert.equal(referenceImages.vulcan.publicationRights, 'licensed');
});

test('首批开放图片同时覆盖 NERF 与 XSHOT，并优先服务具体型号识别', () => {
  const brandByModel = Object.fromEntries(models.map(model => [model.id, model.brandId]));
  const counts = manifest.reduce((result, item) => {
    const brand = brandByModel[item.modelId];
    result[brand] = (result[brand] || 0) + 1;
    assert.match(item.caption, /识别型号/);
    return result;
  }, {});
  assert.deepEqual(counts, { nerf: 20, xshot: 1 });
});

test('三个品牌的已有产品图均保留，只有品牌Logo的型号不伪装为产品封面', () => {
  const scoped = models.filter(model => model.projectileKind !== 'gel');
  assert.equal(scoped.length, 897);
  const brandOnly = new Set(['xshot-xshot-caliber', 'xshot-xshot-ranger-x8']);
  // Their only pictures were on hosts that no longer serve them; Reaper X keeps a group promo photo in its gallery.
  const noPicture = new Set(['pro-fury-x', 'ejector-shell', 'blastercorn', 'blastercorn-big-rizz', 'insanity-micro', 'insanity-manic', 'insanity-clip-mania', 'horrorfire-dread-hammer', 'horrorfire-doomsday'].map(id => 'xshot-xshot-' + id));
  const noCover = new Set([...brandOnly, ...noPicture, 'xshot-xshot-horrorfire-reaper-x']);
  assert.equal(Object.keys(referenceImages).length, scoped.length - noCover.size);
  scoped.forEach(model => {
    if (noCover.has(model.id)) assert.equal(referenceImages[model.id], undefined);
    else assert.ok(referenceImages[model.id], 'missing cover for ' + model.id);
    if (!noPicture.has(model.id)) assert.ok(Array.isArray(imageGalleries[model.id]) && imageGalleries[model.id].length, 'missing gallery for ' + model.id);
  });
  assert.equal(scoped.filter(model => model.brandId === 'nerf').length, 731);
  assert.equal(scoped.filter(model => model.brandId === 'dart-zone').length, 102);
  assert.equal(scoped.filter(model => model.brandId === 'xshot').length, 64);
  assert.ok(Object.values(imageGalleries).filter(images => images.length > 1).length >= 790);
  Object.entries(openImages).forEach(([modelId, image]) => assert.deepEqual(referenceImages[modelId], image));
});

test('远程列表封面使用 320 像素或更小的缩略图，原图库仍保留用于放大', () => {
  const candidates = Object.entries(referenceImages).filter(([, image]) => /static\.wikia\.nocookie\.net/.test(image.src));
  assert.ok(candidates.length > 500);
  candidates.forEach(([modelId, image]) => {
    const match = image.src.match(/scale-to-width-down\/(\d+)(?:[/?]|$)/);
    assert.ok(match && Number(match[1]) <= 320, modelId);
    assert.equal(image.publicationRights, 'reference-only');
    assert.ok(imageGalleries[modelId].length);
  });
});

test('公开运行时不打包许可待确认的 Hasbro 官图副本', () => {
  assert.ok(Object.values(referenceImages).every(image => !/assets\/products/.test(image.src)));
  assert.equal(fs.existsSync(path.join(root, 'miniprogram', 'data', 'official-images.js')), false);
  assert.equal(fs.existsSync(path.join(root, 'miniprogram', 'assets', 'products')), false);
});
