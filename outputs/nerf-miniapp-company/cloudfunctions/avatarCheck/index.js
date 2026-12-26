'use strict';

// Receives the wxa_media_check message push for avatars submitted by community.saveProfile.
// Configure in 云开发控制台「设置 - 其他设置 - 消息推送」: 消息类型 event, 事件类型 wxa_media_check.
const cloud = require('wx-server-sdk');
const crypto = require('crypto');

cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });
const db = cloud.database({ throwOnNotFound: false });
const users = db.collection('community_users');

// getWXContext SOURCE values for calls made from the mini program or the IDE. A message push
// is none of these; refusing them keeps clients from posting forged results.
const CLIENT_SOURCES = new Set(['wx_client', 'wx_devtools', 'wx_localdebug']);

// A push can precede saveProfile's commit. Keep a bounded, short-lived handoff for
// unmatched pushes only. Duplicates cannot change the first recorded verdict.
async function rememberResult(trace, status) {
  const key = crypto.createHash('sha256').update(trace).digest('hex');
  let verdict;
  await db.runTransaction(async transaction => {
    const ref = transaction.collection('community_users').doc('avatar-receipts');
    const { data } = await ref.get();
    const now = Date.now();
    const receipts = (data ? data.receipts : []).filter(item => item.expiresAt > now);
    const prior = receipts.find(item => item.key === key);
    verdict = prior ? prior.status : status;
    if (prior) return;
    receipts.push({ key, status, expiresAt: now + 120000 });
    await ref.set({ data: { receipts: receipts.slice(-64) } });
  });
  return verdict;
}

exports.main = async function (event) {
  const source = String(cloud.getWXContext().SOURCE || '');
  if (source.split(',').some(value => CLIENT_SOURCES.has(value.trim()))) throw new Error('avatarCheck only accepts WeChat message push');
  if (!event || event.Event !== 'wxa_media_check' || typeof event.trace_id !== 'string' || !event.trace_id) return 'success';
  const pending = { avatarTraceId: event.trace_id, avatarStatus: 'pending' };
  const checked = event.errcode === 0 && event.result && typeof event.result.suggest === 'string';
  // Only pass publishes. risky and review are refused, since there is no manual image review queue.
  let status = !checked ? 'failed' : event.result.suggest === 'pass' ? 'passed' : 'rejected';
  const findPending = async () => (await users.where(pending).limit(1).get()).data[0];
  let row = await findPending();
  if (!row) {
    status = await rememberResult(event.trace_id, status);
    // saveProfile may have committed between the first lookup and receipt creation.
    row = await findPending();
    if (!row) return 'success';
  }
  const deadline = row.avatarDeadline || +new Date(row.updatedAt) + 30 * 60000;
  if (!(deadline > Date.now())) status = 'failed';
  const update = { pendingAvatarUrl: '', avatarTraceId: '', avatarStatus: status === 'passed' ? '' : status };
  if (status === 'passed') update.avatarUrl = row.pendingAvatarUrl;
  // The user may have replaced this avatar since the lookup. Match its trace again at write time.
  await users.where({ _id: row._id, ...pending }).update({ data: { ...update, avatarCheckedAt: db.serverDate() } });
  return 'success';
};
