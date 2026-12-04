'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const Module = require('node:module');

function cloudHarness() {
  const records = {};
  const h = {
    openid: 'test-user', failWrite: '',
    seed(name, rows) {
      const table = records[name] || (records[name] = {});
      for (const row of rows) table[row._id] = row;
    },
    rows(name) { return Object.values(records[name] || {}); }
  };
  function matches(row, filter) {
    if (filter.and) return filter.and.every(part => matches(row, part));
    if (filter.or) return filter.or.some(part => matches(row, part));
    return Object.entries(filter).every(([key, value]) => {
      if (value && value.lt !== undefined) return row[key] < value.lt;
      return value instanceof Date ? +row[key] === +value : row[key] === value;
    });
  }
  function collection(data, name) {
    const table = data[name] || (data[name] = {});
    const query = {
      filters: {}, orders: [], size: 100,
      where(filter) { return { ...this, orders: [], filters: filter }; },
      orderBy(key, direction) { this.orders.push([key, direction]); return this; },
      limit(size) { this.size = size; return this; },
      async get() {
        const rows = Object.values(table).filter(row => matches(row, this.filters));
        rows.sort((a,b) => {
          for (const [key, direction] of this.orders) {
            if (a[key] < b[key]) return direction === 'asc' ? -1 : 1;
            if (a[key] > b[key]) return direction === 'asc' ? 1 : -1;
          }
          return 0;
        });
        return { data: rows.slice(0, this.size) };
      },
      doc(id) {
        function write(value, replace) {
          if (h.failWrite === name) throw new Error('database unavailable');
          const row = replace ? { _id: id } : table[id];
          assert.ok(row);
          for (const [key, field] of Object.entries(value)) row[key] = field && field.inc ? row[key] + field.inc : field;
          table[id] = row;
        }
        return {
          get: async () => ({ data: table[id] || null }),
          update: async ({data}) => write(data, false),
          set: async ({data}) => write(data, true)
        };
      }
    };
    return query;
  }
  const db = {
    collection: name => collection(records, name),
    command: { inc: inc => ({ inc }), lt: lt => ({ lt }), and: and => ({ and }), or: or => ({ or }) }, serverDate: () => new Date(),
    async runTransaction(fn) {
      const snapshot = structuredClone(records);
      await fn({ collection: name => collection(snapshot, name) });
      for (const [name, rows] of Object.entries(snapshot)) {
        const table = records[name] || (records[name] = {});
        Object.assign(table, rows);
      }
    }
  };
  const sdk = { init() {}, database: () => db, getWXContext: () => ({OPENID: h.openid}), openapi: { security: { msgSecCheck: async () => ({result:{suggest:'pass'}}) } } };
  function load(name) {
    const file = require.resolve('../cloudfunctions/' + name + '/index');
    const module = new Module(file);
    module.require = name => name === 'wx-server-sdk' ? sdk : require(name);
    module._compile(fs.readFileSync(file, 'utf8'), file);
    return module.exports.main;
  }
  h.call = load('community');
  h.review = load('publicReviews');
  return h;
}

test('下架写入失败保留待处理举报，重试成功才结案', async () => {
  const h = cloudHarness();
  const previous = process.env.COMMUNITY_ADMIN_OPENIDS;
  process.env.COMMUNITY_ADMIN_OPENIDS = h.openid;
  try {
    h.seed('community_posts', [{ _id: 'post', status: 'published' }]);
    h.seed('community_reports', [{ _id: 'report', targetId: 'post', targetType: 'post', status: 'pending' }]);
    const action = { action: 'moderate', reportId: 'report', decision: 'remove' };
    h.failWrite = 'community_posts';
    await assert.rejects(h.call(action), /database unavailable/);
    assert.equal(h.rows('community_reports')[0].status, 'pending');
    h.failWrite = 'community_reports';
    await assert.rejects(h.call(action), /database unavailable/);
    assert.equal(h.rows('community_posts')[0].status, 'published');
    h.failWrite = '';
    await h.call(action);
    assert.equal(h.rows('community_posts')[0].status, 'removed');
    assert.equal(h.rows('community_reports')[0].status, 'removed');
  } finally {
    if (previous === undefined) delete process.env.COMMUNITY_ADMIN_OPENIDS;
    else process.env.COMMUNITY_ADMIN_OPENIDS = previous;
  }
});

test('回复和计数在一次事务内提交，客户端重试同一请求只产生一条', async () => {
  const h = cloudHarness();
  h.seed('community_posts', [{ _id: 'post', status: 'published', replyCount: 0 }]);
  const action = { action: 'reply', postId: 'post', requestId: 'once', text: '一条回复' };
  h.failWrite = 'community_posts';
  await assert.rejects(h.call(action), /database unavailable/);
  assert.equal(h.rows('community_replies').length, 0);
  h.failWrite = '';
  await h.call(action);
  const again = await h.call(action);
  assert.equal(again.post.replyCount, 1);
  assert.equal(again.replies.length, 1);
  const removal = { action: 'delete', targetType: 'reply', targetId: again.replies[0].id };
  await h.call(removal);
  await h.call(removal);
  assert.equal(h.rows('community_posts')[0].replyCount, 0);
});

test('同一时间的主题和回复可以完整翻页，我的旧帖子和最新回复可见', async () => {
  const h = cloudHarness();
  const date = new Date(1700000000000);
  const id = i => String(i).padStart(3, '0');
  h.seed('community_posts', Array.from({ length: 51 }, (_, i) => ({
    _id: id(i), status: 'published', updatedAt: date, openid: i ? 'other' : h.openid, replyCount: 101
  })));
  const first = await h.call({ action: 'list' });
  const second = await h.call({ action: 'list', cursor: first.nextCursor });
  assert.equal(new Set(first.posts.concat(second.posts).map(row => row.id)).size, 51);
  assert.equal(second.nextCursor, null);
  assert.deepEqual((await h.call({ action: 'list', scope: 'mine' })).posts.map(row => row.id), ['000']);
  h.seed('community_replies', Array.from({ length: 101 }, (_, i) => ({
    _id: id(i), postId: '000', status: 'published', createdAt: date, text: '回复 ' + i
  })));
  let batch = await h.call({ action: 'thread', id: '000' });
  let replies = batch.replies;
  assert.equal(replies.at(-1).text, '回复 100');
  while (batch.nextCursor) {
    batch = await h.call({ action: 'thread', id: '000', cursor: batch.nextCursor });
    replies = batch.replies.concat(replies);
  }
  assert.deepEqual(replies.map(row => row.id), Array.from({ length: 101 }, (_, i) => id(i)));
});

test('型号评论可举报、进入管理队列并被原子移除', async () => {
  const h = cloudHarness();
  const previous = process.env.COMMUNITY_ADMIN_OPENIDS;
  process.env.COMMUNITY_ADMIN_OPENIDS = 'moderator';
  try {
    const targetId = 'a'.repeat(64);
    h.seed('reviews', [{ _id: targetId, status: 'published', text: '待审核评价' }]);
    await h.review({ action: 'report', targetId, reason: '内容不当' });
    await assert.rejects(h.call({ action: 'moderationList' }), /无权/);
    h.openid = 'moderator';
    const { reports } = await h.call({ action: 'moderationList' });
    assert.equal(reports[0].targetType, 'review');
    assert.equal(reports[0].targetText, '待审核评价');
    const decision = { action: 'moderate', decision: 'remove', reportId: reports[0].id, targetType: 'review' };
    h.failWrite = 'reviews';
    await assert.rejects(h.call(decision), /database unavailable/);
    assert.equal(h.rows('review_reports')[0].status, 'pending');
    h.failWrite = '';
    assert.deepEqual((await h.call(decision)).reports, []);
    assert.equal(h.rows('reviews')[0].status, 'removed');
    assert.equal(h.rows('review_reports')[0].status, 'removed');
  } finally {
    if (previous === undefined) delete process.env.COMMUNITY_ADMIN_OPENIDS;
    else process.env.COMMUNITY_ADMIN_OPENIDS = previous;
  }
});
