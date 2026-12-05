'use strict';

// Receives the wxa_media_check message push for avatars submitted by community.saveProfile.
// Configure in 云开发控制台「设置 - 其他设置 - 消息推送」: 消息类型 event, 事件类型 wxa_media_check.
const cloud = require('wx-server-sdk');

cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });
const db = cloud.database({ throwOnNotFound: false });
const users = db.collection('community_users');

// getWXContext SOURCE values for calls made from the mini program or the IDE. A message push
// is none of these; refusing them keeps clients from posting forged results.
const CLIENT_SOURCES = new Set(['wx_client', 'wx_devtools', 'wx_localdebug']);

exports.main = async function (event) {
  const source = String(cloud.getWXContext().SOURCE || '');
  if (source.split(',').some(value => CLIENT_SOURCES.has(value.trim()))) throw new Error('avatarCheck only accepts WeChat message push');
  if (!event || event.Event !== 'wxa_media_check' || typeof event.trace_id !== 'string' || !event.trace_id) return 'success';
  const pending = { avatarTraceId: event.trace_id, avatarStatus: 'pending' };
  const { data } = await users.where(pending).limit(1).get();
  const row = data && data[0];
  // Unknown or superseded trace IDs (the user chose another avatar meanwhile) change nothing.
  if (!row) return 'success';
  const checked = event.errcode === 0 && event.result && typeof event.result.suggest === 'string';
  const passed = checked && event.result.suggest === 'pass';
  // Only pass publishes. risky and review are refused, since there is no manual image review queue.
  const update = passed
    ? { avatarUrl: row.pendingAvatarUrl, pendingAvatarUrl: '', avatarTraceId: '', avatarStatus: '' }
    : { pendingAvatarUrl: '', avatarTraceId: '', avatarStatus: checked ? 'rejected' : 'failed' };
  // The user may have replaced this avatar since the lookup. Match its trace again at write time.
  await users.where({ _id: row._id, ...pending }).update({ data: { ...update, avatarCheckedAt: db.serverDate() } });
  return 'success';
};
