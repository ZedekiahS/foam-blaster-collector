'use strict';

const cloud = require('wx-server-sdk');
const crypto = require('crypto');

cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });
const db = cloud.database({ throwOnNotFound: false });
const command = db.command;
const posts = db.collection('community_posts');
const replies = db.collection('community_replies');
const reports = db.collection('community_reports');
const reviewReports = db.collection('review_reports');
const users = db.collection('community_users');

// Expected refusals carry a userFacing flag; main() returns their text so the client can show it.
function fail(message, code) { const error = new Error(message); error.userFacing = true; error.code = code; throw error; }
function validModelId(value) { return value === '' || (typeof value === 'string' && /^[a-z0-9-]{1,120}$/i.test(value)); }
function validTargetId(value) { return typeof value === 'string' && /^[a-z0-9_-]{1,128}$/i.test(value); }
// Only files this app uploaded to community-avatars/ (see core/community.js); never arbitrary web images.
function validAvatar(value) { return value === '' || /^cloud:\/\/[^/\s]+\/community-avatars\/[a-z0-9._-]{1,80}$/i.test(value); }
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

// avatarUrl is the approved, public avatar. A new upload waits in pendingAvatarUrl until
// the avatarCheck function receives a passing wxa_media_check result for avatarTraceId.
// Only the owner ever sees the pending file; the trace ID never leaves the server.
function profileView(row, openid) {
  return {
    nickname: row.nickname || '玩家', avatarUrl: row.avatarUrl || '',
    avatarStatus: row.avatarStatus || '', pendingAvatarUrl: row.avatarStatus === 'pending' ? row.pendingAvatarUrl || '' : '',
    isAdmin: isAdmin(openid)
  };
}

async function profileRow(openid) {
  const ref = users.doc(recordId('profile', openid, 'self'));
  const { data: row } = await ref.get();
  if (!row || row.avatarStatus !== 'pending') return row || {};
  const deadline = row.avatarDeadline || +new Date(row.updatedAt) + 30 * 60000;
  let status = 'failed';
  if (deadline > Date.now()) {
    const { data } = await users.doc('avatar-receipts').get();
    const key = crypto.createHash('sha256').update(row.avatarTraceId).digest('hex');
    const early = data && data.receipts.find(item => item.key === key && item.expiresAt > Date.now());
    if (!early) return row;
    status = early.status;
  }
  const update = { pendingAvatarUrl: '', avatarTraceId: '', avatarStatus: status === 'passed' ? '' : status, avatarCheckedAt: db.serverDate() };
  if (status === 'passed') update.avatarUrl = row.pendingAvatarUrl;
  await users.where({ _id: row._id, avatarStatus: 'pending', avatarTraceId: row.avatarTraceId }).update({ data: update });
  return (await ref.get()).data;
}

async function profile(openid) {
  return profileView(await profileRow(openid), openid);
}

async function submitAvatarCheck(fileID, openid) {
  const { fileList } = await cloud.getTempFileURL({ fileList: [fileID] });
  const file = fileList && fileList[0];
  if (!file || file.status !== 0 || !file.tempFileURL) fail('头像文件读取失败，请重新选择头像。');
  // Cloud calls accept the HTTPS parameter names; the SDK may camel-case the response.
  const response = await cloud.openapi.security.mediaCheckAsync({ media_url: file.tempFileURL, media_type: 2, version: 2, scene: 1, openid });
  const traceId = response && (response.traceId || response.trace_id);
  if (!traceId) throw new Error('mediaCheckAsync returned no trace ID');
  return traceId;
}

async function saveProfile(event, openid) {
  const nickname = String(event.nickname || '').trim();
  const avatarUrl = String(event.avatarUrl || '').trim();
  if (nickname.length < 2 || nickname.length > 16) fail('昵称需为 2 至 16 个字。');
  if (!validAvatar(avatarUrl)) fail('头像地址无效，请重新选择头像。');
  await checkText(nickname, openid);
  const changes = { nickname, updatedAt: db.serverDate() };
  // Older clients send the displayed avatar on every save.
  if (event.avatarChanged !== false) {
    const row = await profileRow(openid);
    if (!avatarUrl || avatarUrl === row.avatarUrl) {
      if (row.avatarStatus || avatarUrl !== (row.avatarUrl || '')) {
        Object.assign(changes, { avatarUrl, pendingAvatarUrl: '', avatarTraceId: '', avatarStatus: '' });
      }
    } else if (avatarUrl !== row.pendingAvatarUrl || row.avatarStatus !== 'pending') {
      Object.assign(changes, { pendingAvatarUrl: avatarUrl, avatarTraceId: await submitAvatarCheck(avatarUrl, openid), avatarStatus: 'pending', avatarDeadline: Date.now() + 30 * 60000 });
    }
  }
  // Keep the external moderation request outside transaction retries.
  let saved;
  await db.runTransaction(async transaction => {
    const ref = transaction.collection('community_users').doc(recordId('profile', openid, 'self'));
    const { data: current } = await ref.get();
    if (current) await ref.update({ data: changes });
    else await ref.set({ data: { openid, ...changes } });
    saved = profileView({ ...current, ...changes }, openid);
  });
  // Read the handoff after committing so a concurrent push always sees the pending trace or is recovered here.
  return changes.avatarTraceId ? profile(openid) : saved;
}

async function checkText(content, openid) {
  const response = await cloud.openapi.security.msgSecCheck({ content, version: 2, scene: 2, openid });
  if (!response || !response.result || response.result.suggest !== 'pass') fail('内容未通过安全检查，请修改后重试。');
}

// Page by the displayed timestamp, then document ID to break ties.
async function readPage(collection, criteria, dateField, cursor) {
  const size = 40;
  let filter = criteria;
  if (cursor) {
    if (!validTargetId(cursor.id) || !Number.isSafeInteger(cursor.time)) fail('分页位置无效。');
    const date = new Date(cursor.time);
    filter = command.and([criteria, command.or([
      { [dateField]: command.lt(date) },
      { [dateField]: date, _id: command.lt(cursor.id) }
    ])]);
  }
  const { data } = await collection.where(filter).orderBy(dateField, 'desc').orderBy('_id', 'desc').limit(size + 1).get();
  const rows = data.slice(0, size);
  const last = rows[rows.length - 1];
  const nextCursor = data.length > size ? { time: new Date(last[dateField]).getTime(), id: last._id } : null;
  return { rows, nextCursor };
}

async function list(openid, event = {}) {
  const criteria = { status: 'published' };
  if (event.scope === 'mine') criteria.openid = openid;
  const { rows, nextCursor } = await readPage(posts, criteria, 'updatedAt', event.cursor);
  return { available: true, posts: rows.map(row => postView(row, openid)), nextCursor };
}

async function thread(event, openid) {
  const id = String(event.id || '');
  if (!validTargetId(id)) fail('主题地址无效。');
  const { data: post } = await posts.doc(id).get();
  if (!post || post.status !== 'published') fail('主题不存在或已被移除。', 'THREAD_GONE');
  const { rows, nextCursor } = await readPage(replies, { postId: id, status: 'published' }, 'createdAt', event.cursor);
  return { available: true, post: postView(post, openid), replies: rows.reverse().map(row => replyView(row, openid)), nextCursor };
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
  const requestId = event.requestId === undefined ? crypto.randomBytes(16).toString('hex') : event.requestId;
  if (!validTargetId(requestId)) fail('主题标识无效。');
  const id = recordId('post', openid, requestId);
  await checkText(title + '\n' + text, openid);
  const author = await profile(openid);
  await db.runTransaction(async transaction => {
    const ref = transaction.collection('community_posts').doc(id);
    const { data: previous } = await ref.get();
    if (previous) {
      if (previous.category !== category || previous.title !== title || previous.text !== text || previous.modelId !== modelId) {
        fail('主题内容已更改，请重新提交。');
      }
      return;
    }
    await ref.set({ data: {
      openid, category, title, text, modelId, authorName: author.nickname, avatarUrl: author.avatarUrl,
      status: 'published', replyCount: 0, createdAt: db.serverDate(), updatedAt: db.serverDate()
    } });
  });
  return list(openid, event);
}

async function reply(event, openid) {
  const postId = String(event.postId || '');
  const text = String(event.text || '').trim();
  if (!validTargetId(postId)) fail('主题地址无效。');
  if (!text || text.length > 500) fail('回复需为 1 至 500 个字。');
  const requestId = event.requestId === undefined ? crypto.randomBytes(16).toString('hex') : event.requestId;
  if (!validTargetId(requestId)) fail('回复标识无效。');
  const id = recordId('reply', openid, postId + ':' + requestId);
  await checkText(text, openid);
  const author = await profile(openid);
  await db.runTransaction(async transaction => {
    const postRef = transaction.collection('community_posts').doc(postId);
    const { data: post } = await postRef.get();
    if (!post || post.status !== 'published') fail('主题不存在或已被移除。', 'THREAD_GONE');
    const replyRef = transaction.collection('community_replies').doc(id);
    const { data: previous } = await replyRef.get();
    if (previous) {
      if (previous.text !== text) fail('回复内容已更改，请重新提交。');
      return;
    }
    await replyRef.set({ data: { openid, postId, text, authorName: author.nickname, avatarUrl: author.avatarUrl, status: 'published', createdAt: db.serverDate() } });
    await postRef.update({ data: { replyCount: command.inc(1), updatedAt: db.serverDate() } });
  });
  return thread({ id: postId }, openid);
}

async function remove(event, openid) {
  const targetId = String(event.targetId || '');
  const targetType = event.targetType === 'reply' ? 'reply' : 'post';
  if (!validTargetId(targetId)) fail('删除对象无效。');
  await db.runTransaction(async transaction => {
    const ref = transaction.collection(targetType === 'reply' ? 'community_replies' : 'community_posts').doc(targetId);
    const { data: target } = await ref.get();
    if (!target || target.openid !== openid) fail('只能删除自己发布的内容。');
    if (target.status !== 'published') return;
    await ref.update({ data: { status: 'deleted', deletedAt: db.serverDate() } });
    if (targetType === 'reply') await transaction.collection('community_posts').doc(target.postId).update({ data: { replyCount: command.inc(-1) } });
  });
  return { ok: true };
}

async function report(event, openid) {
  const targetId = String(event.targetId || '');
  const targetType = event.targetType === 'reply' ? 'reply' : 'post';
  const reason = String(event.reason || '').trim();
  if (!validTargetId(targetId)) fail('举报对象无效。');
  if (!reason || reason.length > 80) fail('请选择举报原因。');
  const { data: target } = await (targetType === 'reply' ? replies : posts).doc(targetId).get();
  if (!target || target.status !== 'published') fail('内容不存在或已被移除。');
  // Forum content cannot be edited, so one report per user and target stays closed once handled.
  const ref = reports.doc(recordId('report-' + targetType, openid, targetId));
  const { data: existing } = await ref.get();
  if (existing) return { ok: true };
  await ref.set({ data: { targetId, targetType, reason, openid, status: 'pending', createdAt: db.serverDate() } });
  return { ok: true };
}

function outdatedReview(report, target) {
  return !target || report.revision !== (target.revision || 'legacy') || report.reportedText !== target.text;
}

async function moderationList(openid) {
  if (!isAdmin(openid)) fail('无权访问内容管理。');
  const pending = collection => collection.where({ status: 'pending' }).orderBy('createdAt', 'asc').limit(100).get();
  const [forum, reviews] = await Promise.all([pending(reports), pending(reviewReports)]);
  const all = forum.data.concat(reviews.data.map(row => ({ ...row, targetType: 'review' })));
  const rows = await Promise.all(all.map(async row => {
    const collection = row.targetType === 'review' ? db.collection('reviews') : row.targetType === 'reply' ? replies : posts;
    const { data: target } = await collection.doc(row.targetId).get();
    const isReview = row.targetType === 'review';
    const targetText = isReview ? row.reportedText || '未记录举报时的评价内容' : (target && target.text) || '内容已不存在';
    return { id: row._id, targetId: row.targetId, targetType: row.targetType, reason: row.reason, status: row.status, date: dateText(row.createdAt), targetTitle: target && target.title || '', targetText, outdated: isReview && outdatedReview(row, target) };
  }));
  return { available: true, reports: rows };
}

async function moderate(event, openid) {
  if (!isAdmin(openid)) fail('无权处理举报。');
  const reportId = String(event.reportId || '');
  const decision = event.decision === 'remove' ? 'remove' : 'dismiss';
  if (!validTargetId(reportId)) fail('举报记录无效。');
  await db.runTransaction(async transaction => {
    const isReview = event.targetType === 'review';
    const reportRef = transaction.collection(isReview ? 'review_reports' : 'community_reports').doc(reportId);
    const { data: report } = await reportRef.get();
    if (!report || report.status !== 'pending') fail('举报记录不存在或已处理。');
    if (decision === 'remove') {
      const isReply = report.targetType === 'reply';
      const targetRef = transaction.collection(isReview ? 'reviews' : isReply ? 'community_replies' : 'community_posts').doc(report.targetId);
      const { data: target } = await targetRef.get();
      if (!target) fail('未能确认被举报内容的状态。');
      if (isReview && outdatedReview(report, target)) fail('评价已更新或无法确认版本，请刷新后关闭旧举报。');
      // An author can delete a reported review and post it again, so removal also covers a deleted one.
      if (target.status === 'published' || (isReview && target.status === 'deleted')) {
        await targetRef.update({ data: { status: 'removed', removedAt: db.serverDate(), removedBy: openid } });
        if (isReply) await transaction.collection('community_posts').doc(target.postId).update({ data: { replyCount: command.inc(-1) } });
      }
    }
    await reportRef.update({ data: { status: decision === 'remove' ? 'removed' : 'dismissed', handledAt: db.serverDate(), handledBy: openid } });
  });
  return moderationList(openid);
}

async function dispatch(event) {
  const context = cloud.getWXContext();
  if (!context.OPENID) fail('无法识别当前用户。');
  if (event.action === 'profile') return profile(context.OPENID);
  if (event.action === 'saveProfile') return saveProfile(event, context.OPENID);
  if (event.action === 'list') return list(context.OPENID, event);
  if (event.action === 'thread') return thread(event, context.OPENID);
  if (event.action === 'publish') return publish(event, context.OPENID);
  if (event.action === 'reply') return reply(event, context.OPENID);
  if (event.action === 'delete') return remove(event, context.OPENID);
  if (event.action === 'report') return report(event, context.OPENID);
  if (event.action === 'moderationList') return moderationList(context.OPENID);
  if (event.action === 'moderate') return moderate(event, context.OPENID);
  fail('不支持的操作。');
}

exports.main = async function (event) {
  try {
    return await dispatch(event);
  } catch (error) {
    if (error && error.userFacing) return error.code ? { error: error.message, code: error.code } : { error: error.message };
    throw error;
  }
};
