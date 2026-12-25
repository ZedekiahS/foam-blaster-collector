'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { createStore, aggregateRatings, STORAGE_KEY } = require('../miniprogram/core/store');

const catalog = [
  { id: 'alpha', publicationStatus: 'draft', variantIds: ['alpha-cn', 'alpha-other'] },
  { id: 'beta', variants: [{ id: 'beta-one', modelId: 'beta', publicationStatus: 'draft' }] }
];

function memoryStorage() {
  let data;
  const adapter = {
    writes: 0,
    fail: false,
    get: function (key) { assert.equal(key, STORAGE_KEY); return data === undefined ? undefined : JSON.parse(JSON.stringify(data)); },
    set: function (key, next) { assert.equal(key, STORAGE_KEY); if (adapter.fail) throw new Error('磁盘已满'); data = JSON.parse(JSON.stringify(next)); adapter.writes++; }
  };
  return adapter;
}

function makeItem(extra) {
  return Object.assign({ modelId: 'alpha', variantId: 'alpha-cn', quantity: 1, note: '', photos: [] }, extra);
}

test('同版本数量和多条实物记录不重复点亮型号或版本', function () {
  const store = createStore(memoryStorage(), catalog);
  const item = store.saveItem(makeItem());
  store.saveItem(makeItem({ id: item.id, quantity: 2 }));
  store.saveItem(makeItem({ quantity: 1 }));
  assert.deepEqual(store.stats(), { modelCount: 1, variantCount: 1, itemCount: 3, unknownCount: 0, wantedCount: 0, recordCount: 2, unknownRecordCount: 0 });
});

test('版本不明先计型号，确认版本保留相同实物 ID', function () {
  const store = createStore(memoryStorage(), catalog);
  const item = store.saveItem(makeItem({ variantId: null, quantity: 2, note: '包装待查' }));
  assert.equal(store.stats().modelCount, 1);
  assert.equal(store.stats().variantCount, 0);
  assert.equal(store.stats().unknownCount, 2);
  const confirmed = store.saveItem(makeItem({ id: item.id, quantity: 2, note: '已确认' }));
  assert.equal(confirmed.id, item.id);
  assert.equal(store.stats().variantCount, 1);
  assert.equal(store.stats().unknownCount, 0);
  assert.equal(store.snapshot().items.length, 1);
});

test('收藏、照片路径、想收、当前体验、追评及回复都能重新读回', function () {
  const storage = memoryStorage();
  const store = createStore(storage, catalog);
  store.saveItem(makeItem({ note: '我的第一把', photos: ['wxfile://saved/one.jpg'] }));
  assert.equal(store.toggleWanted('alpha-cn'), true);
  const first = store.saveReview({ modelId: 'alpha', variantId: 'alpha-cn', score: 9, text: '首评' });
  const later = store.saveReview({ modelId: 'alpha', variantId: 'alpha-cn', score: 6, text: '使用两周后的追评' });
  assert.equal(later.id, first.id);
  store.addReply(first.id, '补充：已经找到原因');
  const reopened = createStore(storage, catalog);
  assert.deepEqual(reopened.snapshot(), store.snapshot());
  const review = reopened.snapshot().reviews[0];
  assert.equal(review.currentScore, 6);
  assert.equal(review.text, '使用两周后的追评');
  assert.deepEqual(review.history.map(function (entry) { return [entry.score, entry.text]; }), [[9, '首评'], [6, '使用两周后的追评']]);
  assert.ok(review.history.every(function (entry) { return Number.isFinite(Date.parse(entry.at)); }));
  assert.equal(review.replies.length, 1);
  assert.equal(review.userId, 'local');
  assert.equal(reopened.snapshot().scope, 'private-local');
});

test('实物照片可选作本机封面，重新打开、编辑、取消和移除照片后状态一致', function () {
  const storage = memoryStorage();
  const store = createStore(storage, catalog);
  const photos = ['saved://one.jpg', 'saved://two.jpg'];
  const original = store.saveItem(makeItem({ photos }));
  assert.equal(original.coverPhoto, undefined);
  const chosen = store.saveItem({ ...original, coverPhoto: photos[1] });
  assert.equal(chosen.coverPhoto, photos[1]);
  const reopened = createStore(storage, catalog);
  assert.deepEqual(reopened.snapshot().items[0], chosen);
  assert.equal(reopened.saveItem({ ...original, note: '改备注', photos: photos.slice().reverse() }).coverPhoto, photos[1]);
  assert.equal(reopened.saveItem({ ...original, photos: [photos[0]] }).coverPhoto, undefined);
  for (const clear of [null, '']) {
    reopened.saveItem(chosen);
    assert.deepEqual(reopened.saveItem({ ...chosen, coverPhoto: clear }), original);
  }
});

test('同型号不同实物只保留一个本机封面，切换失败不会清除旧选择', function () {
  const storage = memoryStorage();
  const store = createStore(storage, catalog);
  const first = store.saveItem(makeItem({ photos: ['a'], coverPhoto: 'a' }));
  const second = store.saveItem(makeItem({ variantId: 'alpha-other', photos: ['b'] }));
  const other = store.saveItem(makeItem({ modelId: 'beta', variantId: 'beta-one', photos: ['c'], coverPhoto: 'c' }));
  const before = store.snapshot();
  assert.deepEqual(before.items, [first, second, other]);
  assert.throws(() => store.saveItem({ ...second, coverPhoto: 'a' }), { code: 'INVALID_INPUT' });
  storage.fail = true;
  assert.throws(() => store.saveItem({ ...second, coverPhoto: 'b' }), { code: 'STORAGE_WRITE_FAILED' });
  assert.deepEqual(store.snapshot(), before);
  assert.deepEqual(createStore(storage, catalog).snapshot(), before);
  storage.fail = false;
  store.saveItem({ ...second, coverPhoto: 'b' });
  const items = createStore(storage, catalog).snapshot().items;
  assert.deepEqual(items.map(item => item.coverPhoto), [undefined, 'b', 'c']);
  assert.deepEqual(items[0].photos, ['a']);
  store.saveItem({ ...items[0], coverPhoto: '' });
  assert.equal(store.snapshot().items[1].coverPhoto, 'b');
  store.removeItem(second.id);
  assert.deepEqual(createStore(storage, catalog).snapshot().items.map(item => item.coverPhoto), [undefined, 'c']);
});

test('草稿版本可以记私人评分，同分追评仍保留记录', function () {
  const store = createStore(memoryStorage(), catalog);
  store.saveReview({ modelId: 'beta', variantId: 'beta-one', score: 8, text: '第一天' });
  store.saveReview({ modelId: 'beta', variantId: 'beta-one', score: 8, text: '一个月后仍然喜欢' });
  assert.equal(store.snapshot().reviews.length, 1);
  assert.equal(store.snapshot().reviews[0].history.length, 2);
});

test('6 人 48 分中同一用户从 9 改 6，人数保持 6，总分变为 45', function () {
  const rows = [9, 8, 8, 8, 8, 7].map(function (score, i) { return { userId: 'user-' + i, variantId: 'alpha-cn', currentScore: score }; });
  assert.deepEqual(aggregateRatings(rows), { total: 48, count: 6, average: 8 });
  rows.push({ userId: 'user-0', variantId: 'alpha-cn', currentScore: 6 });
  assert.deepEqual(aggregateRatings(rows), { total: 45, count: 6, average: 7.5 });
});

test('乱序旧评分不能覆盖有时间标记的新评分，不混不同版本', function () {
  const newest = { userId: 'u', variantId: 'alpha-cn', currentScore: 6, updatedAt: '2026-09-16T01:00:00.000Z' };
  const oldest = { userId: 'u', variantId: 'alpha-cn', currentScore: 9, updatedAt: '2026-09-15T01:00:00.000Z' };
  assert.deepEqual(aggregateRatings([newest, oldest]), { total: 6, count: 1, average: 6 });
  assert.deepEqual(aggregateRatings([]), { total: 0, count: 0, average: null });
  assert.throws(function () { aggregateRatings([newest, Object.assign({}, newest, { variantId: 'beta-one' })]); }, { code: 'INVALID_INPUT' });
});

test('错误归属、错误数量、错误评分不会写入存储', function () {
  const storage = memoryStorage();
  const store = createStore(storage, catalog);
  const badItems = [makeItem({ modelId: 'missing' }), makeItem({ variantId: 'beta-one' }), makeItem({ quantity: 0 }), makeItem({ quantity: -1 }), makeItem({ quantity: 1.5 }), makeItem({ quantity: '2' }), makeItem({ quantity: Infinity }), makeItem({ photos: [{}] })];
  badItems.forEach(function (item) { assert.throws(function () { store.saveItem(item); }, { code: 'INVALID_INPUT' }); });
  [0, 11, 1.5, '8', NaN].forEach(function (score) {
    assert.throws(function () { store.saveReview({ modelId: 'alpha', variantId: 'alpha-cn', score: score, text: '' }); }, { code: 'INVALID_INPUT' });
  });
  assert.throws(function () { store.saveReview({ modelId: 'alpha', variantId: null, score: 8 }); }, { code: 'INVALID_INPUT' });
  assert.throws(function () { store.toggleWanted('missing'); }, { code: 'INVALID_INPUT' });
  assert.throws(function () { store.addReply('missing', '文字'); }, { code: 'INVALID_INPUT' });
  assert.equal(storage.writes, 0);
});

test('已有实物 ID 不能移给不同型号', function () {
  const store = createStore(memoryStorage(), catalog);
  const item = store.saveItem(makeItem());
  assert.throws(function () { store.saveItem({ id: item.id, modelId: 'beta', variantId: 'beta-one', quantity: 1 }); }, { code: 'INVALID_INPUT' });
  assert.equal(store.snapshot().items[0].modelId, 'alpha');
});

test('写入失败时内存仍是上次成功数据，重启也是', function () {
  const storage = memoryStorage();
  const store = createStore(storage, catalog);
  const item = store.saveItem(makeItem());
  const before = store.snapshot();
  storage.fail = true;
  assert.throws(function () { store.saveItem(makeItem({ id: item.id, quantity: 2 })); }, { code: 'STORAGE_WRITE_FAILED' });
  assert.deepEqual(store.snapshot(), before);
  assert.deepEqual(createStore(storage, catalog).snapshot(), before);
});

test('显式 false 保存结果也必须视为失败', function () {
  const store = createStore({ get: function () {}, set: function () { return false; } }, catalog);
  assert.throws(function () { store.toggleWanted('alpha-cn'); }, { code: 'STORAGE_WRITE_FAILED' });
  assert.equal(store.snapshot().wanted.length, 0);
});

test('读取失败或坏数据不会悄悄清空和覆盖', function () {
  let writes = 0;
  const broken = { get: function () { throw new Error('读取失败'); }, set: function () { writes++; } };
  assert.throws(function () { createStore(broken, catalog); }, { code: 'STORAGE_READ_FAILED' });
  [null, '', {}, { schemaVersion: 99, items: [], wanted: [], reviews: [] }].forEach(function (raw) {
    assert.throws(function () { createStore({ get: function () { return raw; }, set: function () { writes++; } }, catalog); }, { code: 'CORRUPT_STORAGE' });
  });
  assert.equal(writes, 0);
});

test('不一致的当前分与历史、未知版本等已存坏数据被拒绝', function () {
  const store = createStore(memoryStorage(), catalog);
  store.saveReview({ modelId: 'alpha', variantId: 'alpha-cn', score: 8 });
  const corrupted = store.snapshot();
  corrupted.reviews[0].currentScore = 4;
  let writes = 0;
  assert.throws(function () { createStore({ get: function () { return corrupted; }, set: function () { writes++; } }, catalog); }, { code: 'CORRUPT_STORAGE' });
  assert.equal(writes, 0);
});

test('快照和返回实体都与内部状态隔离，取消和移除可持久保存', function () {
  const storage = memoryStorage();
  const store = createStore(storage, catalog);
  const item = store.saveItem(makeItem({ photos: ['saved.jpg'] }));
  item.photos.push('outside.jpg');
  const snapshot = store.snapshot();
  snapshot.items[0].quantity = 99;
  assert.equal(store.stats().itemCount, 1);
  assert.equal(store.snapshot().items[0].photos.length, 1);
  store.toggleWanted('alpha-cn');
  assert.equal(store.toggleWanted('alpha-cn'), false);
  assert.equal(store.removeItem(item.id), true);
  assert.equal(store.removeItem(item.id), false);
  const reopened = createStore(storage, catalog);
  assert.equal(reopened.stats().itemCount, 0);
  assert.equal(reopened.stats().wantedCount, 0);
});

test('自定义收藏集保存目标型号、日期并可更新删除', function () {
  const storage = memoryStorage();
  const store = createStore(storage, catalog);
  const set = store.saveCollectionSet({ name: '明年前想集齐', targetDate: '2027-01-01', modelIds: ['alpha', 'beta'] });
  assert.equal(set.id, 'set-1');
  assert.deepEqual(store.snapshot().collectionSets[0], set);
  const updated = store.saveCollectionSet({ id: set.id, name: '今年的目标', targetDate: '', modelIds: ['beta'] });
  assert.deepEqual(updated.modelIds, ['beta']);
  assert.deepEqual(createStore(storage, catalog).snapshot().collectionSets, [updated]);
  assert.throws(function () { store.saveCollectionSet({ name: '', modelIds: ['alpha'] }); }, { code: 'INVALID_INPUT' });
  assert.throws(function () { store.saveCollectionSet({ name: '重复', modelIds: ['alpha', 'alpha'] }); }, { code: 'INVALID_INPUT' });
  assert.equal(store.removeCollectionSet(set.id), true);
  assert.equal(store.snapshot().collectionSets.length, 0);
});

test('旧版本地数据首次读取时自动补上空收藏集列表', function () {
  const storage = memoryStorage();
  storage.set(STORAGE_KEY, { schemaVersion: 1, scope: 'private-local', nextId: 1, items: [], wanted: [], reviews: [] });
  const store = createStore(storage, catalog);
  assert.deepEqual(store.snapshot().collectionSets, []);
});
