const { models } = require('../../data/unified-catalog');
const { getBrand } = require('../../data/brands');
const referenceImages = require('../../data/image-covers');
const { matchesText, searchTokens } = require('../../core/catalog');
const { isBlockedImage } = require('../../utils/image-source');
const ui = require('../../utils/ui');

const SEARCH_LIMIT = 16;

function searchWords(model) {
  return [model.name, model.englishName, model.series]
    .concat(model.aliases || [])
    .concat((model.variants || []).flatMap(variant => [variant.name, variant.productCode]))
    .filter(Boolean);
}

function modelView(model, ownedIds) {
  const brand = getBrand(model.brandId);
  return {
    id: model.id,
    name: model.name,
    englishName: model.englishName && model.englishName !== model.name ? model.englishName : '',
    series: model.series,
    releaseYear: model.releaseYear || '',
    brandLabel: brand.shortLabel,
    brandClass: brand.className,
    cover: referenceImages[model.id] || null,
    owned: ownedIds.has(model.id)
  };
}

Page({
  data: {
    ready: false, error: '', storageError: '', setId: '', name: '', targetDate: '', today: '',
    query: '', hasImageErrors: false, results: [], selected: [], ownedCount: 0, progress: 0, saving: false
  },
  onLoad(options) {
    this.setId = options.id || '';
    this.selectedIds = [];
    this.coverStates = new Map();
    const today = new Date().toISOString().slice(0, 10);
    const app = getApp();
    if (!app.store) {
      this.setData({ storageError: app.storageError || '本机记录暂时无法读取。', today });
      return;
    }
    const snapshot = app.store.snapshot();
    const set = this.setId ? (snapshot.collectionSets || []).find(entry => entry.id === this.setId) : null;
    if (this.setId && !set) {
      this.setData({ error: '这个收藏集不存在或已删除。', today });
      return;
    }
    this.selectedIds = set ? set.modelIds.slice() : [];
    this.setData({ ready: true, setId: this.setId, name: set ? set.name : '', targetDate: set ? set.targetDate : '', today });
    this.savedDraft = this.draftKey();
    this.refreshSelected();
    wx.setNavigationBarTitle({ title: set ? set.name : '新建收藏集' });
  },
  draftKey() { return JSON.stringify([this.data.name, this.data.targetDate, this.selectedIds]); },
  draftChanged() {
    if (this.data.error) this.setData({ error: '' });
    ui.guardLeave(this, this.draftKey() !== this.savedDraft);
  },
  onShow() { if (this.data.ready) this.refreshSelected(); },
  refreshSelected() {
    const snapshot = ui.state();
    const ownedIds = new Set(snapshot.items.map(item => item.modelId));
    let hasImageErrors = false;
    const selected = this.selectedIds.map(id => models.find(model => model.id === id)).filter(Boolean).map(model => {
      const view = modelView(model, ownedIds);
      const state = this.coverStates.get(model.id);
      view.coverAttempt = state ? state.attempt : 0;
      if (state && state.failed) {
        view.cover = null;
        if (!state.blocked) hasImageErrors = true;
      }
      return view;
    });
    const ownedCount = selected.filter(item => item.owned).length;
    this.setData({ selected, ownedCount, hasImageErrors, progress: selected.length ? Math.round(ownedCount / selected.length * 100) : 0 });
    this.refreshResults();
  },
  retryImages() {
    if (!this.data.hasImageErrors) return;
    const changes = { hasImageErrors: false };
    this.data.selected.forEach((item, index) => {
      const state = this.coverStates.get(item.id);
      if (!state || !state.failed || state.blocked) return;
      state.failed = false;
      state.attempt++;
      changes['selected[' + index + '].cover'] = referenceImages[item.id];
      changes['selected[' + index + '].coverAttempt'] = state.attempt;
    });
    this.setData(changes);
  },
  imageError(e) { this.dropCover(e, false); },
  imageLoaded(e) {
    const id = e.currentTarget.dataset.id;
    const cover = referenceImages[id];
    if (cover && isBlockedImage(cover.src, e.detail)) this.dropCover(e, true);
  },
  dropCover(e, blocked) {
    const { id, attempt = 0 } = e.currentTarget.dataset;
    const index = this.data.selected.findIndex(item => item.id === id);
    if (index < 0) return;
    if (!this.coverStates) this.coverStates = new Map();
    const state = this.coverStates.get(id);
    if ((state && state.failed) || Number(attempt) !== (state ? state.attempt : 0)) return;
    this.coverStates.set(id, { attempt: Number(attempt), failed: true, blocked });
    this.setData(Object.assign({ ['selected[' + index + '].cover']: null }, blocked ? {} : { hasImageErrors: true }));
  },
  refreshResults() {
    const tokens = searchTokens(this.data.query);
    if (!tokens.length) { this.setData({ results: [] }); return; }
    const selected = new Set(this.selectedIds);
    const results = models.filter(model => model.projectileKind !== 'gel' && matchesText(searchWords(model), tokens)).slice(0, SEARCH_LIMIT).map(model => {
      const brand = getBrand(model.brandId);
      return { id: model.id, name: model.name, englishName: model.englishName && model.englishName !== model.name ? model.englishName : '', series: model.series, brandLabel: brand.shortLabel, selected: selected.has(model.id) };
    });
    this.setData({ results });
  },
  nameInput(e) { this.setData({ name: e.detail.value }); this.draftChanged(); },
  search(e) { this.setData({ query: e.detail.value }); this.refreshResults(); },
  dateChange(e) { this.setData({ targetDate: e.detail.value }); this.draftChanged(); },
  clearDate() { this.setData({ targetDate: '' }); this.draftChanged(); },
  toggleModel(e) {
    const id = e.currentTarget.dataset.id;
    if (!models.some(model => model.id === id)) return;
    const index = this.selectedIds.indexOf(id);
    if (index >= 0) this.selectedIds.splice(index, 1); else this.selectedIds.push(id);
    this.refreshSelected();
    this.draftChanged();
  },
  removeModel(e) {
    const id = e.currentTarget.dataset.id;
    this.selectedIds = this.selectedIds.filter(modelId => modelId !== id);
    this.refreshSelected();
    this.draftChanged();
  },
  openModel(e) {
    const id = e.currentTarget.dataset.id;
    const item = ui.state().items.find(entry => entry.modelId === id);
    const itemQuery = item ? '&item=' + encodeURIComponent(item.id) : '';
    wx.navigateTo({ url: '/pages/detail/detail?id=' + encodeURIComponent(id) + itemQuery + '&tab=collection' });
  },
  save() {
    if (this.data.saving || !getApp().store) return;
    this.setData({ saving: true, error: '' });
    try {
      const set = getApp().store.saveCollectionSet({ id: this.setId || undefined, name: this.data.name, targetDate: this.data.targetDate, modelIds: this.selectedIds });
      this.setId = set.id;
      this.setData({ setId: set.id, name: set.name, saving: false });
      this.savedDraft = this.draftKey();
      this.draftChanged();
      wx.setNavigationBarTitle({ title: set.name });
      wx.showToast({ title: '收藏集已保存', icon: 'success' });
    } catch (error) {
      this.setData({ saving: false, error: error.message || '收藏集保存失败。' });
    }
  },
  removeSet() {
    if (!this.setId || !getApp().store) return;
    wx.showModal({
      title: '删除这个收藏集？',
      content: '只删除目标清单，不会删除已经收藏的实物记录。',
      confirmText: '确认删除',
      confirmColor: '#ab2424',
      success: result => {
        if (!result.confirm) return;
        ui.run(this, () => {
          getApp().store.removeCollectionSet(this.setId);
          ui.guardLeave(this, false);
          wx.navigateBack();
        });
      }
    });
  }
});
