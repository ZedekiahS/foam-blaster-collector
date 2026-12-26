'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { createStore, STORAGE_KEY } = require('../miniprogram/core/store');

const catalog = [{ id: 'alpha', variantIds: ['alpha-one'] }, { id: 'beta', variantIds: ['beta-one'] }];
const clone = value => JSON.parse(JSON.stringify(value));
function setup() {
  const adapter = { value: undefined, writes: 0, fail: false,
    get(key) { assert.equal(key, STORAGE_KEY); return this.value === undefined ? undefined : clone(this.value); },
    set(key, value) { assert.equal(key, STORAGE_KEY); if (this.fail) throw new Error('storage full'); this.value = clone(value); this.writes++; }
  };
  const store = createStore(adapter, catalog);
  store.saveItem({ modelId: 'alpha', variantId: 'alpha-one', quantity: 2, note: '原有收藏', photos: ['saved://original.jpg'] });
  return { adapter, store };
}
function backup() {
  const source = setup().store;
  source.toggleWanted('beta-one');
  source.saveCollectionSet({ name: '今年目标', targetDate: '2027-01-01', modelIds: ['alpha', 'beta'] });
  source.saveReview({ modelId: 'alpha', variantId: 'alpha-one', score: 9, text: '私人记录' });
  return { app: '软弹收藏家', exportedAt: '2026-10-23T12:00:00.000Z', data: source.snapshot() };
}

test('备份预览不写入，确认后恢复文字与进度，不恢复旧照片路径或论坛字段', () => {
  const { store, adapter } = setup();
  const incoming = backup();
  incoming.data.forum = [{ text: '不能恢复的公开内容' }];
  incoming.data.items[0].public = true;
  const text = JSON.stringify(incoming), before = store.snapshot(), writes = adapter.writes;
  const summary = store.inspectBackup(text);
  assert.deepEqual(summary, { itemCount: 1, wantedCount: 1, collectionSetCount: 1, reviewCount: 1, photoCount: 1 });
  assert.deepEqual(store.snapshot(), before);
  assert.equal(adapter.writes, writes);
  assert.throws(() => store.restoreBackup(text), /确认/);
  store.restoreBackup(text, true);
  const state = store.snapshot();
  assert.deepEqual(state.items[0].photos, []);
  assert.equal(state.items[0].note, '原有收藏');
  assert.equal(state.items[0].public, undefined);
  assert.equal(state.forum, undefined);
  assert.equal(state.collectionSets[0].name, '今年目标');
  assert.equal(state.reviews[0].currentScore, 9);
  assert.equal(store.stats().itemCount, 2);
  assert.equal(adapter.writes, writes + 1);
});

test('文字备份伪造的公开标记不改变私人评分的归属', () => {
  const { store } = setup();
  const incoming = backup();
  const original = clone(incoming.data.reviews);
  incoming.data.reviews[0].history[0].published = true;
  store.restoreBackup(JSON.stringify(incoming), true);
  assert.equal(store.removePublishedReviews('alpha'), false);
  assert.deepEqual(store.snapshot().reviews, original);
});

test('坏 JSON、其他应用、未来 schema、错误型号与版本均不能覆盖现有数据', () => {
  const mutations = [
    b => { b.app = 'other'; }, b => { b.backupVersion = 2; },
    b => { b.data.schemaVersion = 99; }, b => { b.data.scope = 'public'; },
    b => { b.data.items[0].modelId = 'missing'; },
    b => { b.data.items[0].variantId = 'beta-one'; },
    b => { b.data.collectionSets[0].modelIds.push('missing'); },
    b => { b.data.wanted.push('missing'); },
    b => { b.data.reviews[0].userId = 'other'; }
  ];
  const { store, adapter } = setup(), before = store.snapshot(), writes = adapter.writes;
  const invalid = ['{', '{}', 'null', ...mutations.map(mutate => { const b = backup(); mutate(b); return JSON.stringify(b); })];
  invalid.forEach(text => {
    assert.throws(() => store.restoreBackup(text, true), { code: 'INVALID_BACKUP' });
    assert.deepEqual(store.snapshot(), before);
    assert.deepEqual(adapter.value, before);
    assert.equal(adapter.writes, writes);
  });
});

test('存储失败时原数据与内存状态均保留，可以重试', () => {
  const { store, adapter } = setup(), before = store.snapshot(), text = JSON.stringify(backup());
  adapter.fail = true;
  assert.throws(() => store.restoreBackup(text, true), { code: 'STORAGE_WRITE_FAILED' });
  assert.deepEqual(store.snapshot(), before);
  assert.deepEqual(adapter.value, before);
  adapter.fail = false;
  store.restoreBackup(text, true);
  assert.equal(store.snapshot().wanted.length, 1);
});

test('新文字备份不含照片路径，并兼容没有收藏集的旧备份', () => {
  const { store } = setup();
  const exported = store.exportBackup();
  assert.equal(exported.backupVersion, 1);
  assert.equal(exported.photosOmitted, 1);
  assert.deepEqual(exported.data.items[0].photos, []);
  assert.equal(JSON.stringify(exported).includes('saved://original.jpg'), false);
  assert.equal(store.inspectBackup(JSON.stringify(exported)).photoCount, 1);
  const legacy = backup(); delete legacy.data.collectionSets;
  store.restoreBackup(JSON.stringify(legacy), true);
  assert.deepEqual(store.snapshot().collectionSets, []);
});

test('本机封面不随文字备份导出，也不能通过导入恢复照片或封面路径', () => {
  const { store, adapter } = setup();
  const item = store.snapshot().items[0];
  store.saveItem({ ...item, coverPhoto: item.photos[0] });
  assert.equal(store.snapshot().items[0].coverPhoto, item.photos[0]);
  const exported = store.exportBackup();
  assert.equal(exported.photosOmitted, 1);
  assert.doesNotMatch(JSON.stringify(exported), /coverPhoto|saved:\/\//);
  const incoming = backup();
  Object.assign(incoming.data.items[0], { photos: ['saved://foreign.jpg'], coverPhoto: 'saved://foreign.jpg' });
  store.restoreBackup(JSON.stringify(incoming), true);
  assert.doesNotMatch(JSON.stringify(adapter.value), /coverPhoto|saved:\/\//);
  assert.deepEqual(store.snapshot().items[0].photos, []);
});

function pageHarness(store) {
  let definition, modal;
  global.Page = value => { definition = value; };
  global.getApp = () => ({ store });
  global.wx = { showModal(options) { modal = options; }, showToast() {} };
  const path = require.resolve('../miniprogram/pages/about/about');
  delete require.cache[path]; require(path);
  const page = Object.assign({}, definition, { data: clone(definition.data), setData(values) { Object.assign(this.data, values); } });
  return { page, modal: () => modal };
}

test('从本机文字备份恢复时保留匹配的实物照片和封面，不接受粘贴的路径', () => {
  const { store } = setup();
  const item = store.snapshot().items[0];
  const local = store.saveItem({ ...item, coverPhoto: item.photos[0] });
  const text = JSON.stringify(store.exportBackup());
  store.saveItem({ ...local, note: '新备注' });
  const h = pageHarness(store);
  h.page.backupInput({ detail: { value: text } });
  h.page.importData();
  assert.match(h.modal().content, /本机照片/);
  h.modal().success({ confirm: true });
  assert.deepEqual(store.snapshot().items, [local]);
  const tampered = JSON.parse(text);
  tampered.data.items[0].photos = ['saved://other.jpg'];
  tampered.data.items[0].coverPhoto = 'saved://other.jpg';
  tampered.data.photoArchive = [{ photos: ['saved://injected.jpg'] }];
  h.page.backupInput({ detail: { value: JSON.stringify(tampered) } });
  h.page.importData();
  h.modal().success({ confirm: true });
  assert.deepEqual(store.snapshot().items, [local]);
  assert.doesNotMatch(JSON.stringify(store.snapshot()), /other.jpg|injected/);
});

test('编号相同但型号不同的本机照片单独保留，重复恢复和重启后可取回', () => {
  const { store, adapter } = setup();
  const item = store.snapshot().items[0];
  store.saveItem({ ...item, coverPhoto: item.photos[0] });
  const backup = store.exportBackup();
  Object.assign(backup.data.items[0], { modelId: 'beta', variantId: 'beta-one' });
  const h = pageHarness(store);
  for (let i = 0; i < 2; i++) {
    h.page.backupInput({ detail: { value: JSON.stringify(backup) } });
    h.page.importData();
    h.modal().success({ confirm: true });
    assert.deepEqual(store.snapshot().items[0].photos, []);
    assert.equal(store.stats().recordCount, 1);
    assert.equal(h.page.data.archives.length, 1);
    assert.doesNotMatch(JSON.stringify(store.exportBackup()), /saved:|photoArchive/);
  }
  const reloaded = createStore(adapter, catalog), view = pageHarness(reloaded);
  view.page.onShow();
  assert.equal(view.page.data.archives.length, 1);
  const event = { currentTarget: { dataset: { index: 0 } } };
  view.page.recoverPhotos(event);
  view.modal().success({ confirm: false });
  assert.equal(reloaded.stats().recordCount, 1);
  view.page.recoverPhotos(event);
  view.modal().success({ confirm: true });
  assert.equal(view.page.data.archives.length, 0);
  const added = reloaded.snapshot().items[1];
  assert.equal(added.modelId, 'alpha');
  assert.notEqual(added.id, backup.data.items[0].id);
  assert.deepEqual(added.photos, item.photos);
  assert.equal(added.coverPhoto, item.photos[0]);
});

test('恢复页面要求确认覆盖，取消不修改；成功后清除输入', () => {
  const { store, adapter } = setup(), h = pageHarness(store), writes = adapter.writes;
  h.page.backupInput({ detail: { value: JSON.stringify(backup()) } });
  h.page.importData();
  assert.match(h.modal().content, /替换/);
  assert.match(h.modal().content, /照片/);
  assert.equal(adapter.writes, writes);
  h.modal().success({ confirm: false });
  assert.equal(adapter.writes, writes);
  h.page.importData(); h.modal().success({ confirm: true });
  assert.equal(adapter.writes, writes + 1);
  assert.equal(h.page.data.backupText, '');
  assert.equal(h.page.data.showImport, false);
});

test('恢复页面不会用坏备份或读取失败时的空白存储覆盖本机记录', () => {
  const { store, adapter } = setup(), h = pageHarness(store), writes = adapter.writes;
  h.page.backupInput({ detail: { value: 'broken' } });
  h.page.importData();
  assert.ok(h.page.data.error);
  assert.equal(h.modal(), undefined);
  assert.equal(adapter.writes, writes);
  const broken = pageHarness(null);
  broken.page.backupInput({ detail: { value: JSON.stringify(backup()) } });
  broken.page.importData();
  assert.ok(broken.page.data.error);
  assert.equal(broken.modal(), undefined);
});

test('恢复写入失败时页面保留输入以便重试，且不显示成功', () => {
  const { store, adapter } = setup(), h = pageHarness(store), text = JSON.stringify(backup()), before = store.snapshot();
  h.page.backupInput({ detail: { value: text } });
  h.page.setData({ showImport: true });
  adapter.fail = true;
  h.page.importData(); h.modal().success({ confirm: true });
  assert.match(h.page.data.error, /保存到本机失败/);
  assert.equal(h.page.data.backupText, text);
  assert.equal(h.page.data.showImport, true);
  assert.deepEqual(store.snapshot(), before);
  adapter.fail = false;
  h.page.importData(); h.modal().success({ confirm: true });
  assert.equal(h.page.data.backupText, '');
  assert.equal(h.page.data.error, '');
});
