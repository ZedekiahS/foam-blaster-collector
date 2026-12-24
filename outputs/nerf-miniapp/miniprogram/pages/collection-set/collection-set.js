const { models } = require('../../data/unified-catalog');
const { getBrand } = require('../../data/brands');
const referenceImages = require('../../data/image-covers');
const { isBlockedImage } = require('../../utils/image-source');
const ui = require('../../utils/ui');

const SEARCH_LIMIT = 16;

function searchable(model) {
  return [model.name, model.englishName, model.series]
    .concat(model.aliases || [])
    .concat((model.variants || []).flatMap(variant => [variant.name, variant.productCode]))
    .filter(Boolean).join(' ').toLowerCase();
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
    this.failedCoverIds = new Set();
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
    this.refreshSelected();
    wx.setNavigationBarTitle({ title: set ? set.name : '新建收藏集' });
  },
  onShow() { if (this.data.ready) this.refreshSelected(); },
  refreshSelected() {
    const snapshot = ui.state();
    const ownedIds = new Set(snapshot.items.map(item => item.modelId));
    const selected = this.selectedIds.map(id => models.find(model => model.id === id)).filter(Boolean).map(model => {
      const view = modelView(model, ownedIds);
      if (this.failedCoverIds && this.failedCoverIds.has(model.id)) view.cover = null;
      return view;
    });
    const ownedCount = selected.filter(item => item.owned).length;
    this.setData({ selected, ownedCount, progress: selected.length ? Math.round(ownedCount / selected.length * 100) : 0 });
    this.refreshResults();
  },
  retryImages() { this.failedCoverIds = new Set(); this.setData({ hasImageErrors: false }); this.refreshSelected(); },
  imageError(e) { this.dropCover(e.currentTarget.dataset.id, false); },
  imageLoaded(e) {
    const id = e.currentTarget.dataset.id;
    const cover = referenceImages[id];
    if (cover && isBlockedImage(cover.src, e.detail)) this.dropCover(id, true);
  },
  dropCover(id, blocked) {
    if (!this.failedCoverIds) this.failedCoverIds = new Set();
    this.failedCoverIds.add(id);
    const index = this.data.selected.findIndex(item => item.id === id);
    if (index >= 0) this.setData(Object.assign({ ['selected[' + index + '].cover']: null }, blocked ? {} : { hasImageErrors: true }));
  },
  refreshResults() {
    const query = this.data.query.trim().toLowerCase();
    if (!query) { this.setData({ results: [] }); return; }
    const selected = new Set(this.selectedIds);
    const results = models.filter(model => model.projectileKind !== 'gel' && searchable(model).includes(query)).slice(0, SEARCH_LIMIT).map(model => {
      const brand = getBrand(model.brandId);
      return { id: model.id, name: model.name, englishName: model.englishName && model.englishName !== model.name ? model.englishName : '', series: model.series, brandLabel: brand.shortLabel, selected: selected.has(model.id) };
    });
    this.setData({ results });
  },
  nameInput(e) { this.setData({ name: e.detail.value }); },
  search(e) { this.setData({ query: e.detail.value }); this.refreshResults(); },
  dateChange(e) { this.setData({ targetDate: e.detail.value }); },
  clearDate() { this.setData({ targetDate: '' }); },
  toggleModel(e) {
    const id = e.currentTarget.dataset.id;
    if (!models.some(model => model.id === id)) return;
    const index = this.selectedIds.indexOf(id);
    if (index >= 0) this.selectedIds.splice(index, 1); else this.selectedIds.push(id);
    this.refreshSelected();
  },
  removeModel(e) {
    const id = e.currentTarget.dataset.id;
    this.selectedIds = this.selectedIds.filter(modelId => modelId !== id);
    this.refreshSelected();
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
      confirmText: '删除收藏集',
      confirmColor: '#ab2424',
      success: result => {
        if (!result.confirm) return;
        ui.run(this, () => {
          getApp().store.removeCollectionSet(this.setId);
          wx.navigateBack();
        });
      }
    });
  }
});
