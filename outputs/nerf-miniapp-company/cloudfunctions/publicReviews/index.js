'use strict';

const cloud = require('wx-server-sdk');
const crypto = require('crypto');

cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });
const db = cloud.database({ throwOnNotFound: false });
const reviews = db.collection('reviews');
const ownerships = db.collection('ownerships');

// Expected refusals carry a userFacing flag; main() returns their text so the client can show it.
function fail(message) { const error = new Error(message); error.userFacing = true; throw error; }
function validModelId(value) { return typeof value === 'string' && /^[a-z0-9-]{1,120}$/i.test(value); }
function validScore(value) { return Number.isInteger(value) && value >= 1 && value <= 10; }
function recordId(kind, openid, modelId) { return crypto.createHash('sha256').update(kind + ':' + openid + ':' + modelId + ':base').digest('hex'); }
function dateText(value) {
  const date = value instanceof Date ? value : new Date(value);
  if (!Number.isFinite(date.getTime())) return '';
  return date.toISOString();
}

async function list(modelId, currentReviewId) {
  const match = { modelId, versionId: 'base', status: 'published' };
  const response = await reviews.where(match).orderBy('updatedAt', 'desc').limit(50).get();
  const rows = response.data || [];
  // Read the user's own review directly; it may be older than the newest 50.
  const { data: own } = await reviews.doc(currentReviewId).get();
  const aggregate = db.command.aggregate;
  const statsResponse = await reviews.aggregate().match(match).group({ _id: null, count: aggregate.sum(1), average: aggregate.avg('$score') }).end();
  const stats = statsResponse.list && statsResponse.list[0] ? statsResponse.list[0] : { count: 0, average: null };
  const mine = own && own.status === 'published' ? own : null;
  return {
    available: true,
    count: stats.count || 0,
    average: typeof stats.average === 'number' ? Number(stats.average.toFixed(1)) : null,
    mine: mine ? { score: mine.score, text: mine.text, date: dateText(mine.updatedAt) } : null,
    comments: rows.filter(row => row.text).map(row => ({
      id: row._id,
      score: row.score,
      text: row.text,
      date: dateText(row.updatedAt),
      mine: row._id === currentReviewId
    }))
  };
}

async function feed(openid) {
  const response = await reviews.where({ versionId: 'base', status: 'published' }).orderBy('updatedAt', 'desc').limit(50).get();
  return {
    available: true,
    posts: (response.data || []).filter(row => row.text).map(row => ({
      id: row._id, modelId: row.modelId, score: row.score, text: row.text,
      date: dateText(row.updatedAt), mine: row._id === recordId('review', openid, row.modelId)
    }))
  };
}

async function report(targetId, reason, openid) {
  if (!/^[a-f0-9]{64}$/i.test(String(targetId || ''))) fail('举报对象无效。');
  const text = String(reason || '').trim();
  if (!text || text.length > 80) fail('请选择举报原因。');
  await db.runTransaction(async transaction => {
    const { data: target } = await transaction.collection('reviews').doc(targetId).get();
    if (!target || target.status !== 'published') fail('评价不存在或已移除。');
    // An old admin page still holds the previous report ID. Never reuse it across publications.
    const revision = target.revision || 'legacy';
    const key = 'review-report:' + openid + ':' + targetId;
    const reports = transaction.collection('review_reports');
    if (!target.revision) {
      const { data: prior } = await reports.doc(crypto.createHash('sha256').update(key).digest('hex')).get();
      if (prior && prior.status !== 'pending' && prior.reportedText === target.text) return;
    }
    const ref = reports.doc(crypto.createHash('sha256').update(key + ':' + revision + ':' + target.text).digest('hex'));
    const { data: existing } = await ref.get();
    if (existing) return;
    await ref.set({ data: { targetId, revision, reportedText: target.text, reason: text, status: 'pending', createdAt: db.serverDate() } });
  });
  return { ok: true };
}

async function checkText(content, openid) {
  const response = await cloud.openapi.security.msgSecCheck({ content, version: 2, scene: 2, openid });
  if (!response || !response.result || response.result.suggest !== 'pass') fail('体验内容未通过安全检查，请修改后重试。');
}

// The author may publish again later; a review an administrator removed stays removed.
async function remove(modelId, reviewId) {
  await db.runTransaction(async transaction => {
    const ref = transaction.collection('reviews').doc(reviewId);
    const own = await ref.get();
    if (own && own.data && own.data.status === 'published') await ref.update({ data: { status: 'deleted', deletedAt: db.serverDate() } });
  });
  return list(modelId, reviewId);
}

async function dispatch(event) {
  const context = cloud.getWXContext();
  if (!context.OPENID) fail('无法识别当前用户。');
  if (event.action === 'feed') return feed(context.OPENID);
  if (event.action === 'report') return report(event.targetId, event.reason, context.OPENID);
  const modelId = event && event.modelId;
  if (!validModelId(modelId)) fail('型号无效。');
  const reviewId = recordId('review', context.OPENID, modelId);
  if (event.action === 'list') return list(modelId, reviewId);
  if (event.action === 'delete') return remove(modelId, reviewId);
  if (event.action !== 'save') fail('不支持的操作。');
  const score = Number(event.score);
  const text = String(event.text || '').trim();
  if (!validScore(score)) fail('评分必须为 1 至 10 分。');
  if (!text || text.length > 600) fail('体验需为 1 至 600 个字。');
  await checkText(text, context.OPENID);
  const ownershipId = recordId('ownership', context.OPENID, modelId);
  await db.runTransaction(async transaction => {
    const prior = await transaction.collection('reviews').doc(reviewId).get();
    if (prior && prior.data && prior.data.status === 'removed') fail('你对这款型号的评价已被管理员移除，不能重新发布。');
    const owned = await transaction.collection('ownerships').doc(ownershipId).get();
    await transaction.collection('reviews').doc(reviewId).set({ data: {
      modelId, versionId: 'base', revision: crypto.randomBytes(16).toString('hex'), score, text, displayName: '匿名玩家', status: 'published',
      createdAt: prior && prior.data && prior.data.createdAt ? prior.data.createdAt : db.serverDate(),
      updatedAt: db.serverDate()
    } });
    if (!owned || !owned.data) await transaction.collection('ownerships').doc(ownershipId).set({ data: { modelId, versionId: 'base', source: 'rating', createdAt: db.serverDate() } });
  });
  return list(modelId, reviewId);
}

exports.main = async function (event) {
  try {
    return await dispatch(event);
  } catch (error) {
    if (error && error.userFacing) return { error: error.message };
    throw error;
  }
};
