'use strict';

const { models } = require('../../data/unified-catalog');
const { matchesText, searchTokens } = require('../../core/catalog');
const ui = require('../../utils/ui');

const mainModels = models.filter(model => model.projectileKind !== 'gel');
const byId = new Map(mainModels.map(model => [model.id, model]));

function postView(post) {
  const model = post.modelId ? byId.get(post.modelId) : null;
  return Object.assign({}, post, {
    categoryLabel: post.category === 'wanted' ? '求购' : '交流',
    modelName: model ? model.name : '',
    seriesName: model ? model.series : '',
    dateLabel: post.date ? ui.dateText(post.date) : ''
  });
}

Page({
  data: {
    active: 'all', nextCursor: null, loading: true, loadError: '', retryAppend: false, error: '', allPosts: [], posts: [],
    composerOpen: false, category: 'discussion', title: '', text: '',
    query: '', matches: [], selectedModel: null, publishing: false, available: true
  },
  onShow() { this.load(); },
  load(append = false) {
    if (append && (this.data.loading || !this.data.nextCursor)) return;
    const scope = this.data.active;
    const cursor = append ? this.data.nextCursor : null;
    const request = {};
    this.listRequest = request;
    this.setData({ loading: true, loadError: '', retryAppend: append });
    // Coming back from a thread refreshes every page already open, so the list keeps its place.
    const wanted = append ? 1 : this.pages || 1;
    const read = (next, left, posts) => getApp().community.list({ scope, cursor: next }).then(result => {
      const all = posts.concat(result.posts || []);
      if (request === this.listRequest && left > 1 && result.nextCursor) return read(result.nextCursor, left - 1, all);
      return Object.assign({}, result, { posts: all, pages: wanted - left + 1 });
    });
    return read(cursor, wanted, []).then(result => {
      if (request !== this.listRequest) return;
      this.pages = append ? (this.pages || 1) + 1 : result.pages;
      const incoming = result.posts.map(postView);
      const allPosts = append ? this.data.allPosts.concat(incoming) : incoming;
      this.setData({ loading: false, available: result.available !== false, allPosts, posts: this.filtered(allPosts, scope), nextCursor: result.nextCursor || null });
    }).catch(error => {
      if (request === this.listRequest) this.setData({ loading: false, loadError: error.message || '论坛内容加载失败，请稍后重试。' });
    });
  },
  loadMore() { return this.load(true); },
  retryLoad() { return this.load(this.data.retryAppend); },
  filtered(posts, active) {
    if (active === 'all') return posts;
    if (active === 'mine') return posts.filter(post => post.mine);
    return posts;
  },
  selectSection(e) {
    const active = e.currentTarget.dataset.section;
    if (!['all', 'mine'].includes(active)) return;
    this.pages = 1;
    this.setData({ active, posts: this.filtered(this.data.allPosts, active), nextCursor: null, error: '' });
    return this.load();
  },
  chooseCategory(e) {
    const category = e.currentTarget.dataset.category;
    if (category === 'discussion' || category === 'wanted') this.setData({ category, error: '' });
  },
  input(e) {
    const field = e.currentTarget.dataset.field;
    const value = e.detail.value;
    if (field === 'query') {
      const tokens = searchTokens(value);
      const matches = tokens.length ? mainModels.filter(model => matchesText([model.name, model.englishName, model.series].concat(model.aliases || []), tokens)).slice(0, 6).map(model => ({ id: model.id, name: model.name, series: model.series })) : [];
      this.setData({ query: value, matches });
      return;
    }
    if (field === 'title' || field === 'text') this.setData({ [field]: value });
  },
  selectModel(e) {
    const model = byId.get(e.currentTarget.dataset.id);
    if (model) this.setData({ selectedModel: { id: model.id, name: model.name, series: model.series }, query: model.name, matches: [] });
  },
  clearModel() { this.setData({ selectedModel: null, query: '', matches: [] }); },
  toggleComposer() { this.setData({ composerOpen: !this.data.composerOpen, error: '' }); },
  publish() {
    if (this.data.publishing) return;
    const category = this.data.category;
    const title = String(this.data.title || '').trim();
    const text = String(this.data.text || '').trim();
    const model = this.data.selectedModel;
    if (title.length < 2) { this.setData({ error: '请写一个清楚的标题。' }); return; }
    if (!text) { this.setData({ error: '请写下主题内容。' }); return; }
    if (category === 'wanted' && !model) { this.setData({ error: '求购帖请关联具体型号。' }); return; }
    const service = getApp().community;
    if (!service) { this.setData({ error: '论坛服务暂时不可用，请稍后重试。' }); return; }
    this.setData({ publishing: true, error: '' });
    const scope = this.data.active;
    const draft = { category, title, text, modelId: model ? model.id : '' };
    const draftKey = JSON.stringify(draft);
    if (!this.pendingPost || this.pendingPost.draftKey !== draftKey) {
      this.pendingPost = { draftKey, requestId: Date.now().toString(36) + '-' + Math.random().toString(36).slice(2) };
    }
    return service.publish({ ...draft, scope, requestId: this.pendingPost.requestId }).then(result => {
      this.pendingPost = null;
      this.listRequest = null;
      this.pages = 1;
      const allPosts = (result.posts || []).map(postView);
      this.setData({
        loading: false, loadError: '', nextCursor: result.nextCursor || null,
        publishing: false, composerOpen: false, title: '', text: '', query: '', matches: [], selectedModel: null,
        allPosts, posts: this.filtered(allPosts, this.data.active)
      });
      wx.showToast({ title: '主题已发布', icon: 'success' });
      if (scope !== this.data.active) return this.load();
    }).catch(error => this.setData({ publishing: false, error: error.message || '发布失败，请稍后重试。' }));
  },
  openThread(e) { wx.navigateTo({ url: '/pages/forum-thread/forum-thread?id=' + encodeURIComponent(e.currentTarget.dataset.id) }); }
});
