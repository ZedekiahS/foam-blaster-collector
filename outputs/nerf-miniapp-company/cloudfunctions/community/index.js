'use strict';

const cloud = require('wx-server-sdk');
const crypto = require('crypto');

cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });
const db = cloud.database();
const command = db.command;
const posts = db.collection('community_posts');
const replies = db.collection('community_replies');
const reports = db.collection('community_reports');
const users = db.collection('community_users');

function fail(message) { throw new Error(message); }
function validModelId(value) { return value === '' || (typeof value === 'string' && /^[a-z0-9-]{1,120}$/i.test(value)); }
function validTargetId(value) { return typeof value === 'string' && /^[a-z0-9_-]{1,128}$/i.test(value); }
function recordId(kind, openid, value) { return crypto.createHash('sha256').update(kind + ':' + openid + ':' + value).digest('hex'); }
function adminOpenids() { return new Set(String(process.env.COMMUNITY_ADMIN_OPENIDS || '').split(',').map(value => value.trim()).filter(Boolean)); }
function isAdmin(openid) { return adminOpenids().has(openid); }
function dateText(value) {
  const date = value instanceof Date ? value : new Date(value);
  return Number.isFinite(date.getTime()) ? date.toISOString() : '';
}
function postView(row, openid) {
  return {
    id: row._id, category: row.category, title: row.title, text: row.text,
    modelId: row.modelId || '', date: dateText(row.updatedAt || row.createdAt),
    replyCount: Number(row.replyCount) || 0, mine: row.openid === openid,
    authorName: row.authorName || '玩家', avatarUrl: row.avatarUrl || ''
  };
}
function replyView(row, openid) { return { id: row._id, postId: row.postId, text: row.text, date: dateText(row.createdAt), mine: row.openid === openid, authorName: row.authorName || '玩家', avatarUrl: row.avatarUrl || '' }; }

async function profile(openid) {
  const result = await users.doc(recordId('profile', openid, 'self')).get().catch(() => null);
  const row = result && result.data ? result.data : {};
  return { nickname: row.nickname || '玩家', avatarUrl: row.avatarUrl || '', isAdmin: isAdmin(openid) };
}

async function saveProfile(event, openid) {
  const nickname = String(event.nickname || '').trim();
  const avatarUrl = String(event.avatarUrl || '').trim();
  if (nickname.length < 2 || nickname.length > 16) fail('昵称需为 2 至 16 个字。');
  if (avatarUrl && !/^(cloud:\/\/|https:\/\/)/i.test(avatarUrl)) fail('头像地址无效。');
  await checkText(nickname, openid);
  await users.doc(recordId('profile', openid, 'self')).set({ data: { openid, nickname, avatarUrl, updatedAt: db.serverDate() } });
  return { nickname, avatarUrl, isAdmin: isAdmin(openid) };
}

async function checkText(content, openid) {
  const response = await cloud.openapi.security.msgSecCheck({ content, version: 2, scene: 2, openid });
  if (!response || !response.result || response.result.suggest !== 'pass') fail('内容未通过安全检查，请修改后重试。');
}

async function list(openid) {
  const response = await posts.where({ status: 'published' }).orderBy('updatedAt', 'desc').limit(50).get();
  return { available: true, posts: (response.data || []).map(row => postView(row, openid)) };
}

async function thread(event, openid) {
  const id = String(event.id || '');
  if (!validTargetId(id)) fail('主题地址无效。');
  const postResult = await posts.doc(id).get().catch(() => null);
  if (!postResult || !postResult.data || postResult.data.status !== 'published') fail('主题不存在或已被移除。');
  const replyResult = await replies.where({ postId: id, status: 'published' }).orderBy('createdAt', 'asc').limit(100).get();
  return { available: true, post: postView(postResult.data, openid), replies: (replyResult.data || []).map(row => replyView(row, openid)) };
}

async function publish(event, openid) {
  const category = event.category === 'wanted' ? 'wanted' : 'discussion';
  const title = String(event.title || '').trim();
  const text = String(event.text || '').trim();
  const modelId = String(event.modelId || '');
  if (title.length < 2 || title.length > 60) fail('标题需为 2 至 60 个字。');
  if (!text || text.length > 1000) fail('主题内容需为 1 至 1000 个字。');
  if (!validModelId(modelId)) fail('关联型号无效。');
  if (category === 'wanted' && !modelId) fail('求购帖请关联具体型号。');
  await checkText(title + '\n' + text, openid);
  const author = await profile(openid);
  await posts.add({ data: {
    openid, category, title, text, modelId, authorName: author.nickname, avatarUrl: author.avatarUrl,
    status: 'published', replyCount: 0, createdAt: db.serverDate(), updatedAt: db.serverDate()
  } });
  return list(openid);
}

async function reply(event, openid) {
  const postId = String(event.postId || '');
  const text = String(event.text || '').trim();
  if (!validTargetId(postId)) fail('主题地址无效。');
  if (!text || text.length > 500) fail('回复需为 1 至 500 个字。');
  const postResult = await posts.doc(postId).get().catch(() => null);
  if (!postResult || !postResult.data || postResult.data.status !== 'published') fail('主题不存在或已被移除。');
  await checkText(text, openid);
  const author = await profile(openid);
  await replies.add({ data: { openid, postId, text, authorName: author.nickname, avatarUrl: author.avatarUrl, status: 'published', createdAt: db.serverDate() } });
  await posts.doc(postId).update({ data: { replyCount: command.inc(1), updatedAt: db.serverDate() } });
  return thread({ id: postId }, openid);
}

async function remove(event, openid) {
  const targetId = String(event.targetId || '');
  const targetType = event.targetType === 'reply' ? 'reply' : 'post';
  if (!validTargetId(targetId)) fail('删除对象无效。');
  const collection = targetType === 'reply' ? replies : posts;
  const result = await collection.doc(targetId).get().catch(() => null);
  if (!result || !result.data || result.data.openid !== openid) fail('只能删除自己发布的内容。');
  if (result.data.status !== 'published') return { ok: true };
  await collection.doc(targetId).update({ data: { status: 'deleted', deletedAt: db.serverDate() } });
  if (targetType === 'reply' && result.data.postId) await posts.doc(result.data.postId).update({ data: { replyCount: command.inc(-1), updatedAt: db.serverDate() } }).catch(() => null);
  return { ok: true };
}

async function report(event, openid) {
  const targetId = String(event.targetId || '');
  const targetType = event.targetType === 'reply' ? 'reply' : 'post';
  const reason = String(event.reason || '').trim();
  if (!validTargetId(targetId)) fail('举报对象无效。');
  if (!reason || reason.length > 80) fail('请选择举报原因。');
  await reports.doc(recordId('report-' + targetType, openid, targetId)).set({ data: { targetId, targetType, reason, openid, status: 'pending', createdAt: db.serverDate() } });
  return { ok: true };
}

async function moderationList(openid) {
  if (!isAdmin(openid)) fail('无权访问内容管理。');
  const result = await reports.where({ status: 'pending' }).orderBy('createdAt', 'asc').limit(100).get();
  const rows = await Promise.all((result.data || []).map(async row => {
    const collection = row.targetType === 'reply' ? replies : posts;
    const targetResult = await collection.doc(row.targetId).get().catch(() => null);
    const target = targetResult && targetResult.data ? targetResult.data : {};
    return { id: row._id, targetId: row.targetId, targetType: row.targetType, reason: row.reason, status: row.status, date: dateText(row.createdAt), targetTitle: target.title || '', targetText: target.text || '内容已不存在' };
  }));
  return { available: true, reports: rows };
}

async function moderate(event, openid) {
  if (!isAdmin(openid)) fail('无权处理举报。');
  const reportId = String(event.reportId || '');
  const decision = event.decision === 'remove' ? 'remove' : 'dismiss';
  if (!validTargetId(reportId)) fail('举报记录无效。');
  const result = await reports.doc(reportId).get().catch(() => null);
  if (!result || !result.data || result.data.status !== 'pending') fail('举报记录不存在或已处理。');
  if (decision === 'remove') {
    const collection = result.data.targetType === 'reply' ? replies : posts;
    const targetResult = await collection.doc(result.data.targetId).get().catch(() => null);
    const target = targetResult && targetResult.data ? targetResult.data : null;
    if (target && target.status === 'published') {
      await collection.doc(result.data.targetId).update({ data: { status: 'removed', removedAt: db.serverDate(), removedBy: openid } }).catch(() => null);
      if (result.data.targetType === 'reply' && target.postId) await posts.doc(target.postId).update({ data: { replyCount: command.inc(-1), updatedAt: db.serverDate() } }).catch(() => null);
    }
  }
  await reports.doc(reportId).update({ data: { status: decision === 'remove' ? 'removed' : 'dismissed', handledAt: db.serverDate(), handledBy: openid } });
  return moderationList(openid);
}

exports.main = async function (event) {
  const context = cloud.getWXContext();
  if (!context.OPENID) fail('无法识别当前用户。');
  if (event.action === 'profile') return profile(context.OPENID);
  if (event.action === 'saveProfile') return saveProfile(event, context.OPENID);
  if (event.action === 'list') return list(context.OPENID);
  if (event.action === 'thread') return thread(event, context.OPENID);
  if (event.action === 'publish') return publish(event, context.OPENID);
  if (event.action === 'reply') return reply(event, context.OPENID);
  if (event.action === 'delete') return remove(event, context.OPENID);
  if (event.action === 'report') return report(event, context.OPENID);
  if (event.action === 'moderationList') return moderationList(context.OPENID);
  if (event.action === 'moderate') return moderate(event, context.OPENID);
  fail('不支持的操作。');
};
