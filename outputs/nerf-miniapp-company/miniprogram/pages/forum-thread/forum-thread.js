'use strict';

const { models } = require('../../data/unified-catalog');
const ui = require('../../utils/ui');

const byId = new Map(models.map(model => [model.id, model]));
function viewPost(post) {
  if (!post) return null;
  const model = post.modelId ? byId.get(post.modelId) : null;
  return Object.assign({}, post, {
    categoryLabel: post.category === 'wanted' ? '求购' : '交流',
    modelName: model ? model.name : '', modelSeries: model ? model.series : '',
    dateLabel: post.date ? ui.dateText(post.date) : ''
  });
}
function viewReply(reply) { return Object.assign({}, reply, { dateLabel: reply.date ? ui.dateText(reply.date) : '' }); }
function threadGone(error) { return error.code === 'THREAD_GONE' || error.message === '主题不存在或已被移除。'; }

Page({
  data: { id: '', nextCursor: null, loading: true, loadError: '', retryOlder: false, error: '', replyError: '', post: null, replies: [], replyText: '', publishing: false, removed: false },
  onLoad(options) { this.setData({ id: options && options.id ? options.id : '' }); },
  onShow() { this.load(); },
  clearThread(message) {
    this.threadRequest = null;
    this.pendingReply = null;
    this.setData({ removed: true, post: null, replies: [], nextCursor: null, loading: false, retryOlder: false, loadError: message, publishing: false, replyError: '', replyText: '', error: '' });
  },
  load(older = false) {
    if (this.data.removed) return;
    if (older && (this.data.loading || !this.data.nextCursor)) return;
    if (!this.data.id) { this.setData({ loading: false, loadError: '主题地址无效。' }); return Promise.resolve(); }
    const request = {};
    this.threadRequest = request;
    this.setData({ loading: true, loadError: '', retryOlder: older, error: '' });
    return getApp().community.thread({ id: this.data.id, cursor: older ? this.data.nextCursor : null }).then(result => {
      if (this.threadRequest !== request) return;
      if (result.post === null && result.available === true) return this.clearThread('主题不存在或已被移除。');
      if (!result.post) throw new Error('主题暂时无法加载，请稍后重试。');
      const incoming = (result.replies || []).map(viewReply);
      this.setData({ loading: false, post: viewPost(result.post), replies: older ? incoming.concat(this.data.replies) : incoming, nextCursor: result.nextCursor || null });
    }).catch(error => {
      if (this.threadRequest !== request) return;
      if (threadGone(error)) return this.clearThread(error.message);
      this.setData({ loading: false, loadError: error.message || '主题加载失败。' });
    });
  },
  olderReplies() { return this.load(true); },
  retryLoad() { return this.load(this.data.retryOlder); },
  input(e) { this.setData({ replyText: e.detail.value }); },
  openModel() {
    if (this.data.post && this.data.post.modelId) wx.navigateTo({ url: '/pages/detail/detail?id=' + encodeURIComponent(this.data.post.modelId) });
  },
  reply() {
    if (this.data.publishing || this.data.removed) return;
    const text = String(this.data.replyText || '').trim();
    if (!text) { this.setData({ replyError: '请先写下回复。' }); return; }
    this.setData({ publishing: true, replyError: '' });
    if (!this.pendingReply || this.pendingReply.text !== text) {
      this.pendingReply = { text, requestId: Date.now().toString(36) + '-' + Math.random().toString(36).slice(2) };
    }
    const priorLoad = this.threadRequest;
    return getApp().community.reply({ postId: this.data.id, text, requestId: this.pendingReply.requestId }).then(result => {
      if (this.data.removed) return;
      this.pendingReply = null;
      if (priorLoad === this.threadRequest) this.threadRequest = null;
      this.setData({ publishing: false, loading: !!this.threadRequest && this.data.loading, loadError: '', nextCursor: result.nextCursor || null, replyText: '', post: viewPost(result.post), replies: (result.replies || []).map(viewReply) });
      wx.showToast({ title: '回复已发布', icon: 'success' });
    }).catch(error => {
      if (this.data.removed) return;
      if (threadGone(error)) return this.clearThread(error.message);
      this.setData({ publishing: false, replyError: error.message || '回复失败，请稍后重试。' });
    });
  },
  report(e) {
    const id = e.currentTarget.dataset.id;
    const targetType = e.currentTarget.dataset.type || 'post';
    wx.showModal({ title: '举报这条内容？', content: '举报后会进入人工审核。', success: result => {
      if (!result.confirm) return;
      getApp().community.report({ id, targetType, reason: '内容不当' }).then(() => wx.showToast({ title: '已提交举报', icon: 'none' })).catch(error => this.setData({ error: error.message || '举报提交失败。' }));
    } });
  },
  remove(e) {
    const id = e.currentTarget.dataset.id;
    const targetType = e.currentTarget.dataset.type || 'post';
    wx.showModal({ title: targetType === 'post' ? '删除这个主题？' : '删除这条回复？', content: '删除后不会再公开显示。', success: result => {
      if (!result.confirm) return;
      getApp().community.remove({ id, targetType }).then(() => {
        if (this.data.removed) return;
        wx.showToast({ title: '已删除', icon: 'none' });
        if (targetType === 'post') wx.navigateBack();
        else this.setData({ replies: this.data.replies.filter(reply => reply.id !== id), 'post.replyCount': Math.max(0, (this.data.post.replyCount || 0) - 1) });
      }).catch(error => this.setData({ error: error.message || '删除失败。' }));
    } });
  }
});
