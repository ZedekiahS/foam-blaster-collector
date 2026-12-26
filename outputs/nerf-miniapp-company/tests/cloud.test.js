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
    async function read(value) {
      const snapshot = structuredClone(value);
      if (name === 'community_users' && h.afterNextProfileRead) {
        const afterRead = h.afterNextProfileRead;
        h.afterNextProfileRead = null;
        await afterRead();
      }
      return { data: snapshot };
    }
    const query = {
      filters: {}, orders: [], size: 100,
      where(filter) { return { ...this, orders: [], filters: filter }; },
      async update({ data: fields }) {
        const rows = Object.values(table).filter(row => matches(row, this.filters));
        for (const row of rows) await this.doc(row._id).update({ data: fields });
      },
      async add({ data: row }) { const _id = name + '-' + (Object.keys(table).length + 1); table[_id] = { ...row, _id }; return { _id }; },
      orderBy(key, direction) { this.orders.push([key, direction]); return this; },
      limit(size) { this.size = size; return this; },
      aggregate() {
        let filter = {};
        const pipeline = {
          match(value) { filter = value; return pipeline; },
          group() { return pipeline; },
          async end() {
            const rows = Object.values(table).filter(row => matches(row, filter));
            return { list: rows.length ? [{ count: rows.length, average: rows.reduce((sum, row) => sum + row.score, 0) / rows.length }] : [] };
          }
        };
        return pipeline;
      },
      async get() {
        const rows = Object.values(table).filter(row => matches(row, this.filters));
        rows.sort((a,b) => {
          for (const [key, direction] of this.orders) {
            if (a[key] < b[key]) return direction === 'asc' ? -1 : 1;
            if (a[key] > b[key]) return direction === 'asc' ? 1 : -1;
          }
          return 0;
        });
        return read(rows.slice(0, this.size));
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
          get: () => read(table[id] || null),
          update: async ({data}) => write(data, false),
          set: async ({data}) => write(data, true)
        };
      }
    };
    return query;
  }
  const db = {
    collection: name => collection(records, name),
    command: { inc: inc => ({ inc }), lt: lt => ({ lt }), and: and => ({ and }), or: or => ({ or }), aggregate: { sum: () => null, avg: () => null } }, serverDate: () => new Date(),
    async runTransaction(fn) {
      const snapshot = structuredClone(records);
      await fn({ collection: name => collection(snapshot, name) });
      for (const [name, rows] of Object.entries(snapshot)) {
        const table = records[name] || (records[name] = {});
        Object.assign(table, rows);
      }
    }
  };
  h.source = 'wx_client';
  h.mediaChecks = [];
  const sdk = {
    init() {}, database: () => db, getWXContext: () => ({ OPENID: h.openid, SOURCE: h.source }),
    getTempFileURL: async ({ fileList }) => ({ fileList: fileList.map(fileID => ({ fileID, status: 0, tempFileURL: 'https://tmp.example/' + fileID.split('/').pop() })) }),
    openapi: { security: {
      msgSecCheck: async () => ({result:{suggest:'pass'}}),
      mediaCheckAsync: async params => { h.mediaChecks.push(params); return { errCode: 0, errMsg: 'ok', traceId: 'trace-' + h.mediaChecks.length }; }
    } }
  };
  function load(name) {
    const file = require.resolve('../cloudfunctions/' + name + '/index');
    const module = new Module(file);
    module.require = name => name === 'wx-server-sdk' ? sdk : require(name);
    module._compile(fs.readFileSync(file, 'utf8'), file);
    return module.exports.main;
  }
  h.call = load('community');
  h.review = load('publicReviews');
  const avatarCheck = load('avatarCheck');
  // Message push arrives from WeChat, not from a mini program client.
  h.push = event => { const source = h.source; h.source = 'wx_unknown'; return avatarCheck(event).finally(() => { h.source = source; }); };
  h.avatarCheck = avatarCheck;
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

test('发帖响应丢失后并发重试只保留原主题，新的请求可以发布同文', async () => {
  const h = cloudHarness();
  const draft = { action: 'publish', title: '收藏交流', text: '本周的新收藏', requestId: 'first' };
  await h.call(draft); // The server committed this post, but the response never reached the client.
  const original = structuredClone(h.rows('community_posts')[0]);
  const retries = await Promise.all([h.call(draft), h.call(draft)]);
  for (const result of retries) assert.deepEqual(result.posts.map(post => post.id), [original._id]);
  assert.deepEqual(h.rows('community_posts'), [original]);
  await h.call({ ...draft, requestId: 'second' });
  assert.equal(h.rows('community_posts').length, 2);
});

test('发帖请求标识按用户隔离，修改已提交的内容不能复用旧标识', async () => {
  const h = cloudHarness();
  const draft = { action: 'publish', title: '主题标题', text: '原始内容', modelId: 'shockwave', requestId: 'shared' };
  await h.call(draft);
  for (const edit of [{ title: '新标题' }, { text: '修改内容' }, { category: 'wanted' }, { modelId: 'other' }]) {
    assert.ok((await h.call({ ...draft, ...edit })).error);
  }
  assert.equal(h.rows('community_posts').length, 1);
  assert.equal(h.rows('community_posts')[0].text, draft.text);
  h.openid = 'another-user';
  await h.call(draft);
  assert.equal(h.rows('community_posts').length, 2);
});

test('发帖兼容旧客户端，每次未带请求标识的主动提交仍可创建新主题', async () => {
  const h = cloudHarness();
  const draft = { action: 'publish', title: '同样的标题', text: '同样的正文' };
  await h.call(draft);
  await h.call(draft);
  assert.equal(h.rows('community_posts').length, 2);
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
    assert.deepEqual(await h.call({ action: 'moderationList' }), { error: '无权访问内容管理。' });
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

function withAdmin(openid, fn) {
  const previous = process.env.COMMUNITY_ADMIN_OPENIDS;
  process.env.COMMUNITY_ADMIN_OPENIDS = openid;
  return Promise.resolve().then(fn).finally(() => {
    if (previous === undefined) delete process.env.COMMUNITY_ADMIN_OPENIDS;
    else process.env.COMMUNITY_ADMIN_OPENIDS = previous;
  });
}

test('同一读者举报改写后的评价，旧管理页不能移除新评价或关闭新举报', async () => {
  const h = cloudHarness();
  await withAdmin('moderator', async () => {
    const save = { action: 'save', modelId: 'nerf-x', score: 6, text: '原评价' };
    await h.review(save);
    const report = { action: 'report', targetId: h.rows('reviews')[0]._id, reason: '内容不当' };
    h.openid = 'reader';
    await h.review(report);
    h.openid = 'moderator';
    const old = (await h.call({ action: 'moderationList' })).reports[0];
    const decision = { action: 'moderate', targetType: 'review', reportId: old.id, decision: 'remove' };
    h.openid = 'test-user';
    await h.review({ ...save, text: '新评价' });
    h.openid = 'reader';
    await h.review(report);
    h.openid = 'moderator';
    assert.match((await h.call(decision)).error, /已更新/);
    assert.equal(h.rows('reviews')[0].status, 'published');
    const pending = (await h.call({ action: 'moderationList' })).reports;
    assert.equal(pending.find(row => row.id === old.id).outdated, true);
    const current = pending.find(row => row.targetText === '新评价');
    assert.notEqual(current.id, old.id);
    assert.equal(current.outdated, false);
    const result = await h.call({ ...decision, decision: 'dismiss' });
    assert.deepEqual(result.reports.map(row => row.id), [current.id]);
    assert.match((await h.call(decision)).error, /已处理/);
    assert.deepEqual((await h.call({ ...decision, reportId: current.id })).reports, []);
    assert.equal(h.rows('reviews')[0].status, 'removed');
  });
});

test('相同文字删后重发和其他读者举报时，旧举报只可结案，不可移除新版本', async () => {
  const h = cloudHarness();
  await withAdmin('moderator', async () => {
    const save = { action: 'save', modelId: 'nerf-x', score: 6, text: '体验相同' };
    await h.review(save);
    const report = { action: 'report', targetId: h.rows('reviews')[0]._id, reason: '内容不当' };
    h.openid = 'reader';
    await h.review(report);
    const oldId = h.rows('review_reports')[0]._id;
    h.openid = 'test-user';
    await h.review({ action: 'delete', modelId: save.modelId });
    await h.review(save);
    for (const reader of ['reader', 'other-reader', 'reader']) {
      h.openid = reader;
      await h.review(report);
    }
    h.openid = 'moderator';
    const result = await h.call({ action: 'moderate', targetType: 'review', reportId: oldId, decision: 'remove' });
    assert.match(result.error, /已更新/);
    assert.equal(h.rows('reviews')[0].status, 'published');
    const { reports } = await h.call({ action: 'moderationList' });
    assert.equal(reports.length, 3);
    assert.equal(reports.filter(row => !row.outdated).length, 2);
  });
});

test('没有版本号的历史举报不能用旧请求下架评价，已有评价可重新提报并正常审核', async () => {
  const h = cloudHarness();
  await withAdmin('moderator', async () => {
    const targetId = 'c'.repeat(64);
    h.seed('reviews', [{ _id: targetId, status: 'published', text: '历史评价' }]);
    h.seed('review_reports', [{ _id: 'legacy', targetId, status: 'pending', reportedText: '历史评价' }]);
    h.openid = 'moderator';
    const old = { action: 'moderate', targetType: 'review', reportId: 'legacy', decision: 'remove' };
    assert.match((await h.call(old)).error, /已更新/);
    assert.equal(h.rows('reviews')[0].status, 'published');
    h.openid = 'reader';
    await h.review({ action: 'report', targetId, reason: '内容不当' });
    h.openid = 'moderator';
    const { reports } = await h.call({ ...old, decision: 'dismiss' });
    assert.equal(reports.length, 1);
    await h.call({ ...old, reportId: reports[0].id });
    assert.equal(h.rows('reviews')[0].status, 'removed');
  });
});

test('被管理员移除的型号评价不能由作者重新发布', async () => {
  const h = cloudHarness();
  const reviewId = require('node:crypto').createHash('sha256').update('review:' + h.openid + ':nerf-x:base').digest('hex');
  h.seed('reviews', [{ _id: reviewId, modelId: 'nerf-x', versionId: 'base', score: 1, text: '违规内容', status: 'removed' }]);
  const result = await h.review({ action: 'save', modelId: 'nerf-x', score: 1, text: '违规内容' });
  assert.match(result.error, /已被管理员移除/);
  assert.equal(h.rows('reviews')[0].status, 'removed');
  assert.equal(h.rows('ownerships').length, 0);
});

test('已处理的举报不会被同一用户重新打开，不存在的内容不能举报', async () => {
  const h = cloudHarness();
  await withAdmin('moderator', async () => {
    h.seed('community_posts', [{ _id: 'post', status: 'published', openid: 'author' }]);
    const reportPost = { action: 'report', targetId: 'post', targetType: 'post', reason: '内容不当' };
    await h.call(reportPost);
    h.openid = 'moderator';
    const forumReport = h.rows('community_reports')[0];
    await h.call({ action: 'moderate', reportId: forumReport._id, decision: 'dismiss' });
    h.openid = 'test-user';
    assert.deepEqual(await h.call(reportPost), { ok: true });
    assert.equal(h.rows('community_reports').length, 1);
    assert.equal(h.rows('community_reports')[0].status, 'dismissed');
    assert.match((await h.call({ action: 'report', targetId: 'missing', targetType: 'reply', reason: '内容不当' })).error, /不存在/);
    assert.equal(h.rows('community_reports').length, 1);

    const targetId = 'b'.repeat(64);
    h.seed('reviews', [{ _id: targetId, status: 'published', text: '原评价' }]);
    const reportReview = { action: 'report', targetId, reason: '内容不当' };
    await h.review(reportReview);
    h.openid = 'moderator';
    const reviewReport = h.rows('review_reports')[0];
    await h.call({ action: 'moderate', reportId: reviewReport._id, decision: 'dismiss', targetType: 'review' });
    h.openid = 'test-user';
    await h.review(reportReview);
    assert.equal(h.rows('review_reports')[0].status, 'dismissed');
    h.rows('reviews')[0].text = '改写后的评价';
    await h.review(reportReview);
    const reports = h.rows('review_reports');
    assert.equal(reports.length, 2);
    const old = reports.find(row => row._id === reviewReport._id);
    assert.equal(old.status, 'dismissed');
    assert.equal(old.reportedText, '原评价');
    const current = reports.find(row => row._id !== reviewReport._id);
    assert.equal(current.status, 'pending');
    assert.equal(current.reportedText, '改写后的评价');
  });
});

test('意外故障仍以异常抛出，不被当作可展示的提示', async () => {
  const h = cloudHarness();
  h.seed('community_posts', [{ _id: 'post', status: 'published', replyCount: 0 }]);
  h.failWrite = 'community_posts';
  await assert.rejects(h.call({ action: 'reply', postId: 'post', requestId: 'r1', text: '回复' }), /database unavailable/);
});

test('删除或移除回复只减少计数，不把主题顶到最前', async () => {
  const h = cloudHarness();
  h.seed('community_posts', [{ _id: 'post', status: 'published', replyCount: 0, updatedAt: new Date(1700000000000) }]);
  const first = await h.call({ action: 'reply', postId: 'post', requestId: 'r1', text: '第一条' });
  await h.call({ action: 'reply', postId: 'post', requestId: 'r2', text: '第二条' });
  assert.ok(+h.rows('community_posts')[0].updatedAt > 1700000000000, '新回复会更新主题时间');
  // Pin the last-activity time far in the past so any later write would be visible.
  const replied = 1600000000000;
  h.rows('community_posts')[0].updatedAt = new Date(replied);
  await h.call({ action: 'delete', targetType: 'reply', targetId: first.replies[0].id });
  assert.equal(+h.rows('community_posts')[0].updatedAt, replied);
  await withAdmin('moderator', async () => {
    h.openid = 'reporter';
    const second = h.rows('community_replies').find(row => row.text === '第二条');
    await h.call({ action: 'report', targetId: second._id, targetType: 'reply', reason: '内容不当' });
    h.openid = 'moderator';
    await h.call({ action: 'moderate', reportId: h.rows('community_reports')[0]._id, decision: 'remove' });
  });
  assert.equal(h.rows('community_posts')[0].replyCount, 0);
  assert.equal(+h.rows('community_posts')[0].updatedAt, replied);
});

test('我的评分不受最新 50 条评价的限制，被移除后不再算作我的评分', async () => {
  const h = cloudHarness();
  const reviewId = require('node:crypto').createHash('sha256').update('review:' + h.openid + ':nerf-x:base').digest('hex');
  const base = { modelId: 'nerf-x', versionId: 'base', status: 'published' };
  h.seed('reviews', [{ ...base, _id: reviewId, score: 9, text: '我的老评价', updatedAt: new Date(1600000000000) }]);
  h.seed('reviews', Array.from({ length: 50 }, (_, i) => ({ ...base, _id: 'other-' + i, score: 5, text: '别人 ' + i, updatedAt: new Date(1700000000000 + i) })));
  const result = await h.review({ action: 'list', modelId: 'nerf-x' });
  assert.equal(result.count, 51);
  assert.equal(result.comments.length, 50);
  assert.deepEqual({ score: result.mine.score, text: result.mine.text }, { score: 9, text: '我的老评价' });
  h.rows('reviews').find(row => row._id === reviewId).status = 'removed';
  assert.equal((await h.review({ action: 'list', modelId: 'nerf-x' })).mine, null);
});

test('论坛头像只接受本应用上传到 community-avatars 的云文件', async () => {
  const h = cloudHarness();
  const save = avatarUrl => h.call({ action: 'saveProfile', nickname: '泡棉玩家', avatarUrl });
  for (const bad of ['https://example.com/a.jpg', 'cloud://env-1.bucket/other/a.jpg', 'cloud://env-1.bucket/community-avatars/../x.jpg', 'http://tmp/a.jpg']) {
    assert.match((await save(bad)).error, /头像地址无效/, bad);
  }
  assert.equal(h.rows('community_users').length, 0);
  const good = 'cloud://env-1.bucket/community-avatars/1700000000000-abc123.jpg';
  assert.equal((await save(good)).pendingAvatarUrl, good);
  assert.equal((await save('')).avatarUrl, '');
});

const AVATAR_A = 'cloud://env-1.bucket/community-avatars/1700000000000-a.jpg';
const AVATAR_B = 'cloud://env-1.bucket/community-avatars/1700000000001-b.jpg';
const saveAvatar = (h, avatarUrl) => h.call({ action: 'saveProfile', nickname: '泡棉玩家', avatarUrl });
const mediaPush = (traceId, suggest, errcode = 0) => ({
  MsgType: 'event', Event: 'wxa_media_check', trace_id: traceId, version: 2, errcode,
  result: { suggest, label: suggest === 'pass' ? 100 : 20002 }
});

test('早于资料落库的头像回调只使用首次结果，重复和超期的收据不会放行', async () => {
  for (const suggest of ['pass', 'risky']) {
    const h = cloudHarness();
    await h.push(mediaPush('trace-1', suggest));
    await h.push(mediaPush('trace-1', suggest === 'pass' ? 'risky' : 'pass'));
    const saved = await saveAvatar(h, AVATAR_A);
    assert.equal(saved.avatarStatus, suggest === 'pass' ? '' : 'rejected');
    assert.equal(saved.avatarUrl, suggest === 'pass' ? AVATAR_A : '');
    assert.equal(saved.pendingAvatarUrl, '');
    await h.push(mediaPush('trace-1', 'pass'));
    assert.deepEqual(await h.call({ action: 'profile' }), saved);
  }
  const h = cloudHarness();
  await h.push(mediaPush('trace-1', 'pass'));
  const early = h.rows('community_users').find(row => row.receipts);
  early.receipts[0].expiresAt = Date.now() - 1;
  assert.equal((await saveAvatar(h, AVATAR_A)).avatarStatus, 'pending');
});

test('回调查询与资料提交交错时再次匹配，未知结果保存数量受限', async () => {
  const h = cloudHarness();
  h.afterNextProfileRead = () => saveAvatar(h, AVATAR_A);
  await h.push(mediaPush('trace-1', 'pass'));
  const user = h.rows('community_users').find(row => row.openid);
  assert.equal(user.avatarUrl, AVATAR_A);
  assert.equal(user.avatarStatus, '');
  for (let i = 0; i < 70; i++) await h.push(mediaPush('unknown-' + i, 'pass'));
  const receiptRows = h.rows('community_users').filter(row => row.receipts);
  assert.equal(receiptRows.length, 1);
  assert.equal(receiptRows[0].receipts.length, 64);
  assert.doesNotMatch(JSON.stringify(receiptRows), /unknown-|cloud:\/\//);
});

test('头像回调丢失后可重新送审，超时及替换后的旧结果都不会公开', async () => {
  const h = cloudHarness();
  await saveAvatar(h, AVATAR_A);
  await h.push(mediaPush('trace-1', 'pass'));
  await saveAvatar(h, AVATAR_B);
  h.rows('community_users').find(row => row.openid).avatarDeadline = Date.now() - 1;
  const expired = await h.call({ action: 'profile' });
  assert.equal(expired.avatarStatus, 'failed');
  assert.equal(expired.pendingAvatarUrl, '');
  assert.equal(expired.avatarUrl, AVATAR_A);
  assert.equal((await saveAvatar(h, AVATAR_B)).avatarStatus, 'pending');
  assert.equal(h.mediaChecks.length, 3);
  await h.push(mediaPush('trace-2', 'pass'));
  assert.equal((await h.call({ action: 'profile' })).avatarStatus, 'pending');
  h.rows('community_users').find(row => row.openid).avatarDeadline = Date.now() - 1;
  await h.push(mediaPush('trace-3', 'pass'));
  assert.equal((await h.call({ action: 'profile' })).avatarUrl, AVATAR_A);
  assert.equal((await h.call({ action: 'profile' })).avatarStatus, 'failed');
});

test('主题和回复均明确告知客户端主题已移除', async () => {
  const h = cloudHarness();
  h.seed('community_posts', [{ _id: 'post', status: 'removed' }]);
  for (const event of [{ action: 'thread', id: 'post' }, { action: 'reply', postId: 'post', text: '回复' }]) {
    const result = await h.call(event);
    assert.equal(result.code, 'THREAD_GONE');
    assert.match(result.error, /已被移除/);
  }
  assert.equal(h.rows('community_replies').length, 0);
});

test('新头像提交异步检查，审核通过前不公开，通过后才用于新帖子', async () => {
  const h = cloudHarness();
  const saved = await saveAvatar(h, AVATAR_A);
  assert.deepEqual(h.mediaChecks, [{ media_url: 'https://tmp.example/1700000000000-a.jpg', media_type: 2, version: 2, scene: 1, openid: h.openid }]);
  assert.deepEqual({ avatarUrl: saved.avatarUrl, avatarStatus: saved.avatarStatus, pendingAvatarUrl: saved.pendingAvatarUrl }, { avatarUrl: '', avatarStatus: 'pending', pendingAvatarUrl: AVATAR_A });
  assert.doesNotMatch(JSON.stringify(saved) + JSON.stringify(await h.call({ action: 'profile' })), /trace-/);
  await h.call({ action: 'publish', title: '审核前', text: '正文' });
  assert.equal(h.rows('community_posts')[0].avatarUrl, '');

  assert.equal(await h.push(mediaPush('trace-1', 'pass')), 'success');
  const approved = await h.call({ action: 'profile' });
  assert.deepEqual({ avatarUrl: approved.avatarUrl, avatarStatus: approved.avatarStatus, pendingAvatarUrl: approved.pendingAvatarUrl }, { avatarUrl: AVATAR_A, avatarStatus: '', pendingAvatarUrl: '' });
  await h.call({ action: 'publish', title: '审核后', text: '正文' });
  assert.equal(h.rows('community_posts').find(row => row.title === '审核后').avatarUrl, AVATAR_A);

  await saveAvatar(h, AVATAR_A);
  assert.equal(h.mediaChecks.length, 1, '已通过的头像再次保存不重复送检');
});

test('未通过、需复核或检查出错的头像不公开，原头像保留', async () => {
  for (const [suggest, errcode, status] of [['risky', 0, 'rejected'], ['review', 0, 'rejected'], ['pass', -1008, 'failed']]) {
    const h = cloudHarness();
    await saveAvatar(h, AVATAR_A);
    await h.push(mediaPush('trace-1', 'pass'));
    await saveAvatar(h, AVATAR_B);
    await h.push(mediaPush('trace-2', suggest, errcode));
    const result = await h.call({ action: 'profile' });
    assert.deepEqual({ avatarUrl: result.avatarUrl, avatarStatus: result.avatarStatus, pendingAvatarUrl: result.pendingAvatarUrl }, { avatarUrl: AVATAR_A, avatarStatus: status, pendingAvatarUrl: '' }, suggest + ' ' + errcode);
  }
});

test('头像审核结果不能由小程序端伪造，过期的检查结果不生效', async () => {
  const h = cloudHarness();
  await saveAvatar(h, AVATAR_A);
  for (const source of ['wx_client', 'wx_devtools', 'wx_localdebug', 'wx_client,scf']) {
    h.source = source;
    await assert.rejects(h.avatarCheck(mediaPush('trace-1', 'pass')), /message push/);
  }
  h.source = 'wx_client';
  assert.equal((await h.call({ action: 'profile' })).avatarStatus, 'pending');

  await saveAvatar(h, AVATAR_A);
  assert.equal(h.mediaChecks.length, 1, '审核中的同一头像不重复送检');
  await saveAvatar(h, AVATAR_B);
  await h.push(mediaPush('trace-1', 'pass'));
  await h.push(mediaPush('unknown-trace', 'pass'));
  await h.push({ MsgType: 'event', Event: 'other_event', trace_id: 'trace-2' });
  const result = await h.call({ action: 'profile' });
  assert.deepEqual({ avatarUrl: result.avatarUrl, avatarStatus: result.avatarStatus, pendingAvatarUrl: result.pendingAvatarUrl }, { avatarUrl: '', avatarStatus: 'pending', pendingAvatarUrl: AVATAR_B });
  await h.push(mediaPush('trace-2', 'pass'));
  assert.equal((await h.call({ action: 'profile' })).avatarUrl, AVATAR_B);
});

test('换头像与旧审核回调并发时，只有新头像的审核结果生效', async () => {
  for (const suggest of ['pass', 'risky']) {
    const h = cloudHarness();
    await saveAvatar(h, AVATAR_A);
    h.afterNextProfileRead = () => saveAvatar(h, AVATAR_B);
    await h.push(mediaPush('trace-1', suggest));
    const pending = await h.call({ action: 'profile' });
    assert.equal(pending.pendingAvatarUrl, AVATAR_B);
    assert.equal(pending.avatarStatus, 'pending');
    assert.equal(pending.avatarUrl, '');
    await h.push(mediaPush('trace-2', 'pass'));
    assert.equal((await h.call({ action: 'profile' })).avatarUrl, AVATAR_B);
  }
});

test('修改昵称与审核回调并发时，保存资料保留最新审核结果', async () => {
  for (const suggest of ['pass', 'risky']) {
    const h = cloudHarness();
    await saveAvatar(h, AVATAR_A);
    h.afterNextProfileRead = () => h.push(mediaPush('trace-1', suggest));
    // Older clients always send the avatar displayed when the form was opened.
    const saved = await h.call({ action: 'saveProfile', nickname: '新的昵称', avatarUrl: AVATAR_A });
    assert.equal(saved.nickname, '新的昵称');
    assert.equal(saved.avatarUrl, suggest === 'pass' ? AVATAR_A : '');
    assert.equal(saved.avatarStatus, suggest === 'pass' ? '' : 'rejected');
    assert.equal(saved.pendingAvatarUrl, '');
    assert.deepEqual(await h.call({ action: 'profile' }), saved);
    assert.equal(h.mediaChecks.length, 1);
  }
});

test('只改昵称时，旧表单里的头像不会重新送审', async () => {
  const h = cloudHarness();
  await saveAvatar(h, AVATAR_A);
  await h.push(mediaPush('trace-1', 'risky'));
  const saved = await h.call({ action: 'saveProfile', nickname: '新的昵称', avatarUrl: AVATAR_A, avatarChanged: false });
  assert.equal(saved.nickname, '新的昵称');
  assert.equal(saved.avatarStatus, 'rejected');
  assert.equal(saved.pendingAvatarUrl, '');
  assert.equal(h.mediaChecks.length, 1);
});

test('作者删除评价后可以重新发布，管理员移除已删除的被举报评价后不能再发布', async () => {
  const h = cloudHarness();
  const save = { action: 'save', modelId: 'model-one', score: 6, text: '体验' };
  await h.review(save);
  const removed = await h.review({ action: 'delete', modelId: 'model-one' });
  assert.equal(removed.count, 0);
  assert.equal(removed.mine, null);
  assert.equal(h.rows('reviews')[0].status, 'deleted');
  assert.equal(h.rows('ownerships').length, 1);
  assert.equal((await h.review(save)).mine.score, 6);
  const author = h.openid;
  h.openid = 'reporter';
  await h.review({ action: 'delete', modelId: 'model-one' });
  assert.equal(h.rows('reviews')[0].status, 'published', '只能删除自己的评价');
  await h.review({ action: 'report', targetId: h.rows('reviews')[0]._id, reason: '内容不当' });
  h.openid = author;
  await h.review({ action: 'delete', modelId: 'model-one' });
  await withAdmin('moderator', async () => {
    h.openid = 'moderator';
    const { reports } = await h.call({ action: 'moderationList' });
    await h.call({ action: 'moderate', decision: 'remove', reportId: reports[0].id, targetType: 'review' });
  });
  h.openid = author;
  await h.review({ action: 'delete', modelId: 'model-one' });
  assert.equal(h.rows('reviews')[0].status, 'removed');
  assert.match((await h.review(save)).error, /管理员移除/);
});
