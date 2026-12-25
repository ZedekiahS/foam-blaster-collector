'use strict';

const PREVIEW_KEY = 'nerf-atlas.public-review-preview.v1';

function validScore(value) {
  return Number.isInteger(value) && value >= 1 && value <= 10;
}

function normalize(result) {
  const value = result && result.result ? result.result : result || {};
  return {
    available: value.available !== false,
    average: typeof value.average === 'number' ? value.average : null,
    count: Number(value.count) || 0,
    comments: Array.isArray(value.comments) ? value.comments : [],
    mine: value.mine || null
  };
}

function normalizeFeed(result) {
  const value = result && result.result ? result.result : result || {};
  return { available: value.available !== false, posts: Array.isArray(value.posts) ? value.posts : [] };
}

// The cloud functions return { error } for refusals the user can act on; show that text.
// Anything else is an infrastructure failure whose raw WeChat message stays in the console.
function checked(response) {
  const value = response && response.result ? response.result : response || {};
  if (typeof value.error === 'string' && value.error) {
    const error = new Error(value.error);
    error.userFacing = true;
    throw error;
  }
  return response;
}

function cloudFailure(message) {
  return error => {
    if (error && error.userFacing) throw error;
    if (typeof console !== 'undefined' && console.error) console.error('[public reviews cloud]', error);
    throw new Error(message);
  };
}

function previewAdapter() {
  function read() {
    const value = wx.getStorageSync(PREVIEW_KEY);
    return value && typeof value === 'object' ? value : {};
  }
  function write(value) { wx.setStorageSync(PREVIEW_KEY, value); }
  function result(modelId) {
    const record = read()[modelId];
    const comments = record ? [{ id: 'preview-local', score: record.score, text: record.text, date: record.date, mine: true }] : [];
    return { available: true, average: record ? record.score : null, count: comments.length, comments, mine: record || null };
  }
  return {
    list(modelId) { return Promise.resolve(result(modelId)); },
    feed() {
      const records = read();
      return Promise.resolve({ available: true, posts: Object.keys(records).map(modelId => ({
        id: 'preview-' + modelId, modelId, score: records[modelId].score,
        text: records[modelId].text, date: records[modelId].date, mine: true
      })).filter(post => post.text).sort((a, b) => String(b.date).localeCompare(String(a.date))) });
    },
    save(input) {
      const records = read();
      records[input.modelId] = { score: input.score, text: input.text, date: new Date().toISOString() };
      write(records);
      return Promise.resolve(result(input.modelId));
    },
    remove(input) {
      const records = read();
      delete records[input.modelId];
      write(records);
      return Promise.resolve(result(input.modelId));
    },
    report() { return Promise.resolve({ ok: true }); }
  };
}

function cloudAdapter() {
  return {
    list(modelId) {
      return wx.cloud.callFunction({ name: 'publicReviews', data: { action: 'list', modelId } }).then(checked).then(normalize).catch(cloudFailure('玩家评分暂时无法加载，请稍后重试。'));
    },
    feed() {
      return wx.cloud.callFunction({ name: 'publicReviews', data: { action: 'feed' } }).then(checked).then(normalizeFeed).catch(cloudFailure('玩家评分暂时无法加载，请稍后重试。'));
    },
    save(input) {
      return wx.cloud.callFunction({ name: 'publicReviews', data: { action: 'save', modelId: input.modelId, score: input.score, text: input.text } }).then(checked).then(normalize).catch(cloudFailure('评分发布失败，请稍后重试。'));
    },
    remove(input) {
      return wx.cloud.callFunction({ name: 'publicReviews', data: { action: 'delete', modelId: input.modelId } }).then(checked).then(normalize).catch(cloudFailure('评价删除失败，请稍后重试。'));
    },
    report(input) {
      return wx.cloud.callFunction({ name: 'publicReviews', data: { action: 'report', targetId: input.id, reason: input.reason || '内容不当' } }).then(checked).then(response => response.result || response).catch(cloudFailure('举报提交失败，请稍后重试。'));
    }
  };
}

function unavailableAdapter() {
  const empty = { available: false, average: null, count: 0, comments: [], mine: null };
  return { list() { return Promise.resolve(empty); }, feed() { return Promise.resolve({ available: false, posts: [] }); }, save() { return Promise.reject(new Error('公开评分服务暂时不可用，请稍后重试。')); }, remove() { return Promise.reject(new Error('公开评分服务暂时不可用，请稍后重试。')); }, report() { return Promise.reject(new Error('举报服务暂时不可用，请稍后重试。')); } };
}

function createPublicReviews() {
  if (typeof window !== 'undefined' && window.__NERF_LIVE_PREVIEW__) return previewAdapter();
  if (typeof wx !== 'undefined' && wx.cloud && typeof wx.cloud.callFunction === 'function') return cloudAdapter();
  return unavailableAdapter();
}

module.exports = { createPublicReviews, PREVIEW_KEY, validScore };
