'use strict';

const PREVIEW_KEY = 'foam-atlas.community-preview.v2';

function valueOf(result) { return result && result.result ? result.result : result || {}; }
function normalizeList(result) {
  const value = valueOf(result);
  return { available: value.available !== false, posts: Array.isArray(value.posts) ? value.posts : [], nextCursor: value.nextCursor || null };
}
function normalizeThread(result) {
  const value = valueOf(result);
  return {
    available: value.available !== false,
    nextCursor: value.nextCursor || null,
    post: value.post,
    replies: Array.isArray(value.replies) ? value.replies : []
  };
}
function normalizeProfile(result) {
  const value = valueOf(result);
  const avatarStatus = ['pending', 'rejected', 'failed'].includes(value.avatarStatus) ? value.avatarStatus : '';
  return { nickname: value.nickname || '玩家', avatarUrl: value.avatarUrl || '', avatarStatus, pendingAvatarUrl: avatarStatus === 'pending' ? value.pendingAvatarUrl || '' : '', isAdmin: value.isAdmin === true };
}

// The cloud functions return { error } for refusals the user can act on; show that text.
// Anything else is an infrastructure failure whose raw WeChat message stays in the console.
function checked(response) {
  const value = response && response.result ? response.result : response || {};
  if (typeof value.error === 'string' && value.error) {
    const error = new Error(value.error);
    error.userFacing = true;
    error.code = value.code;
    throw error;
  }
  return response;
}

function cloudFailure(message) {
  return error => {
    if (error && error.userFacing) throw error;
    if (typeof console !== 'undefined' && console.error) console.error('[community cloud]', error);
    throw new Error(message);
  };
}

function previewAdapter() {
  function read() {
    const value = wx.getStorageSync(PREVIEW_KEY);
    const state = value && typeof value === 'object' ? value : {};
    return {
      posts: Array.isArray(state.posts) ? state.posts : [],
      replies: Array.isArray(state.replies) ? state.replies : [],
      profile: state.profile && typeof state.profile === 'object' ? state.profile : { nickname: '玩家', avatarUrl: '', isAdmin: true },
      reports: Array.isArray(state.reports) ? state.reports : []
    };
  }
  function write(value) { wx.setStorageSync(PREVIEW_KEY, value); }
  function list() { return Promise.resolve({ available: true, posts: read().posts }); }
  return {
    list,
    profile() { return Promise.resolve(normalizeProfile(read().profile || {})); },
    saveProfile(input) {
      const state = read();
      state.profile.nickname = input.nickname;
      if (input.avatarChanged !== false) state.profile.avatarUrl = input.avatarUrl || '';
      write(state);
      return Promise.resolve(normalizeProfile(state.profile));
    },
    thread(input) {
      const state = read();
      return Promise.resolve({
        available: true,
        post: state.posts.find(post => post.id === input.id) || null,
        replies: state.replies.filter(reply => reply.postId === input.id)
      });
    },
    publish(input) {
      const state = read();
      const id = 'preview-topic-' + (input.requestId || Date.now());
      const previous = state.posts.find(post => post.id === id);
      if (input.requestId && previous) {
        if (previous.category !== input.category || previous.title !== input.title || previous.text !== input.text || previous.modelId !== (input.modelId || '')) {
          return Promise.reject(new Error('主题内容已更改，请重新提交。'));
        }
        return list();
      }
      const now = new Date().toISOString();
      state.posts.unshift({
        id, category: input.category, title: input.title,
        text: input.text, modelId: input.modelId || '', date: now, mine: true, replyCount: 0,
        authorName: (state.profile && state.profile.nickname) || '玩家', avatarUrl: (state.profile && state.profile.avatarUrl) || ''
      });
      write(state);
      return list();
    },
    reply(input) {
      const state = read();
      const post = state.posts.find(item => item.id === input.postId);
      if (!post) return Promise.reject(new Error('主题不存在或已被移除。'));
      const reply = { id: 'preview-reply-' + Date.now(), postId: input.postId, text: input.text, date: new Date().toISOString(), mine: true, authorName: (state.profile && state.profile.nickname) || '玩家', avatarUrl: (state.profile && state.profile.avatarUrl) || '' };
      state.replies.push(reply);
      post.replyCount = (post.replyCount || 0) + 1;
      write(state);
      return Promise.resolve({ available: true, post, replies: state.replies.filter(item => item.postId === input.postId) });
    },
    remove(input) {
      const state = read();
      if (input.targetType === 'reply') {
        const reply = state.replies.find(item => item.id === input.id && item.mine);
        state.replies = state.replies.filter(item => item.id !== input.id || !item.mine);
        const post = reply ? state.posts.find(item => item.id === reply.postId) : null;
        if (post) post.replyCount = Math.max(0, (post.replyCount || 0) - 1);
      } else state.posts = state.posts.filter(post => post.id !== input.id || !post.mine);
      write(state);
      return Promise.resolve({ ok: true });
    },
    report(input) {
      const state = read();
      state.reports = state.reports || [];
      const targetType = input.targetType || 'post';
      const target = targetType === 'reply' ? state.replies.find(item => item.id === input.id) : state.posts.find(item => item.id === input.id);
      state.reports.unshift({ id: 'preview-report-' + Date.now(), targetId: input.id, targetType, reason: input.reason || '内容不当', status: 'pending', date: new Date().toISOString(), targetTitle: target && target.title ? target.title : '', targetText: target && target.text ? target.text : '' });
      write(state);
      return Promise.resolve({ ok: true });
    },
    moderationList() { return Promise.resolve({ available: true, reports: read().reports || [] }); },
    moderate(input) {
      const state = read();
      const report = (state.reports || []).find(item => item.id === input.reportId);
      if (report) report.status = input.decision === 'remove' ? 'removed' : 'dismissed';
      if (report && input.decision === 'remove') {
        if (report.targetType === 'reply') state.replies = state.replies.filter(item => item.id !== report.targetId);
        else state.posts = state.posts.filter(item => item.id !== report.targetId);
      }
      write(state);
      return Promise.resolve({ available: true, reports: (state.reports || []).filter(item => item.status === 'pending') });
    }
  };
}

function cloudAdapter() {
  return {
    list({ scope = 'all', cursor = null } = {}) { return wx.cloud.callFunction({ name: 'community', data: { action: 'list', scope, cursor } }).then(checked).then(normalizeList).catch(cloudFailure('论坛服务暂时不可用，请稍后重试。')); },
    profile() { return wx.cloud.callFunction({ name: 'community', data: { action: 'profile' } }).then(checked).then(response => normalizeProfile(response)).catch(cloudFailure('论坛资料暂时不可用，请稍后重试。')); },
    saveProfile(input) {
      const avatar = input.avatarUrl || '';
      const upload = avatar && !/^cloud:\/\//.test(avatar) && wx.cloud.uploadFile
        ? wx.cloud.uploadFile({ cloudPath: 'community-avatars/' + Date.now() + '-' + Math.random().toString(36).slice(2) + '.jpg', filePath: avatar }).then(result => result.fileID)
        : Promise.resolve(avatar);
      return upload.then(avatarUrl => wx.cloud.callFunction({ name: 'community', data: { action: 'saveProfile', nickname: input.nickname, avatarUrl, avatarChanged: input.avatarChanged !== false } })).then(checked).then(response => normalizeProfile(response)).catch(cloudFailure('论坛资料暂时不可用，请稍后重试。'));
    },
    thread(input) { return wx.cloud.callFunction({ name: 'community', data: { action: 'thread', id: input.id, cursor: input.cursor || null } }).then(checked).then(normalizeThread).catch(cloudFailure('主题暂时无法加载，请稍后重试。')); },
    publish(input) { return wx.cloud.callFunction({ name: 'community', data: Object.assign({ action: 'publish' }, input) }).then(checked).then(normalizeList).catch(cloudFailure('发布失败，请稍后重试。')); },
    reply(input) { return wx.cloud.callFunction({ name: 'community', data: { action: 'reply', postId: input.postId, text: input.text, requestId: input.requestId } }).then(checked).then(normalizeThread).catch(cloudFailure('回复失败，请稍后重试。')); },
    remove(input) { return wx.cloud.callFunction({ name: 'community', data: { action: 'delete', targetId: input.id, targetType: input.targetType || 'post' } }).then(checked).then(response => valueOf(response)).catch(cloudFailure('删除失败，请稍后重试。')); },
    report(input) { return wx.cloud.callFunction({ name: 'community', data: { action: 'report', targetId: input.id, targetType: input.targetType || 'post', reason: input.reason || '内容不当' } }).then(checked).then(response => valueOf(response)).catch(cloudFailure('举报提交失败，请稍后重试。')); },
    moderationList() { return wx.cloud.callFunction({ name: 'community', data: { action: 'moderationList' } }).then(checked).then(response => valueOf(response)).catch(cloudFailure('内容管理暂时不可用，请稍后重试。')); },
    moderate(input) { return wx.cloud.callFunction({ name: 'community', data: { action: 'moderate', reportId: input.reportId, decision: input.decision, targetType: input.targetType || 'post' } }).then(checked).then(response => valueOf(response)).catch(cloudFailure('处理失败，请稍后重试。')); }
  };
}

function unavailableAdapter() {
  const unavailable = () => Promise.reject(new Error('论坛服务暂时不可用，请稍后重试。'));
  return { list: () => Promise.resolve({ available: false, posts: [] }), profile: () => Promise.resolve({ nickname: '玩家', avatarUrl: '', isAdmin: false }), saveProfile: unavailable, thread: unavailable, publish: unavailable, reply: unavailable, remove: unavailable, report: unavailable, moderationList: unavailable, moderate: unavailable };
}

function createCommunity() {
  if (typeof window !== 'undefined' && window.__NERF_LIVE_PREVIEW__) return previewAdapter();
  if (typeof wx !== 'undefined' && wx.cloud && typeof wx.cloud.callFunction === 'function') return cloudAdapter();
  return unavailableAdapter();
}

module.exports = { createCommunity, PREVIEW_KEY };
