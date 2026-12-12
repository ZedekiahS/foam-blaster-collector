const { models } = require('../../data/unified-catalog');
const { brands, getBrand } = require('../../data/brands');
const ui = require('../../utils/ui');
const photos = require('../../utils/photos');

function percent(value, total) {
  return total ? Math.round(value / total * 100) : 0;
}

Page({
  data: {
    ready: false, showBrands: false, storageError: '', error: '', items: [], collectionSets: [], brandProgress: [], stats: {},
    modelTotal: models.filter(model => model.projectileKind !== 'gel').length,
    variantTotal: models.filter(model => model.projectileKind !== 'gel').reduce((total, model) => total + model.variants.length, 0)
  },
  onShow() { this.refresh(); },
  refresh() {
    const app = getApp();
    if (!app.store) {
      this.setData({ ready: false, storageError: app.storageError || '本机记录暂时无法读取。' });
      return;
    }
    ui.run(this, () => {
      const snapshot = app.store.snapshot();
      const stats = app.store.stats();
      const ownedModelIds = new Set(snapshot.items.map(item => item.modelId));
      const ownedVariantIds = new Set(snapshot.items.filter(item => item.variantId).map(item => item.variantId));
      const items = snapshot.items.map(item => {
        const model = models.find(entry => entry.id === item.modelId);
        if (!model) return null;
        const variant = model.variants.find(entry => entry.id === item.variantId);
        const brand = getBrand(model.brandId);
        return Object.assign({}, item, {
          modelName: model.name,
          seriesName: model.series,
          brandLabel: brand.shortLabel,
          brandClass: brand.className,
          variantName: variant ? variant.name : '版本待确认',
          unknown: item.variantId === null,
          photos: item.photos.map(path => ({ path, broken: false }))
        });
      }).filter(Boolean);
      const brandProgress = brands.map(brand => {
        const entries = models.filter(model => model.brandId === brand.id && model.projectileKind !== 'gel');
        const variants = entries.reduce((all, model) => all.concat(model.variants), []);
        const modelCount = entries.filter(model => ownedModelIds.has(model.id)).length;
        const variantCount = variants.filter(variant => ownedVariantIds.has(variant.id)).length;
        return {
          id: brand.id, name: brand.shortLabel, className: brand.className,
          modelCount, modelTotal: entries.length, variantCount, variantTotal: variants.length,
          modelProgress: percent(modelCount, entries.length),
          variantProgress: percent(variantCount, variants.length)
        };
      });
      const collectionSets = (snapshot.collectionSets || []).map(set => {
        const selectedModels = set.modelIds.map(id => models.find(model => model.id === id)).filter(Boolean);
        const ownedCount = selectedModels.filter(model => ownedModelIds.has(model.id)).length;
        return Object.assign({}, set, {
          modelCount: selectedModels.length,
          ownedCount,
          remainingCount: selectedModels.length - ownedCount,
          progress: percent(ownedCount, selectedModels.length),
          preview: selectedModels.slice(0, 3).map(model => model.name).join('、'),
          targetDateLabel: set.targetDate ? set.targetDate.replace(/-/g, '.') + ' 前' : '未设置日期'
        });
      });
      this.setData({
        ready: true, storageError: '', items, collectionSets, brandProgress, stats,
        modelProgress: percent(stats.modelCount, this.data.modelTotal),
        variantProgress: percent(stats.variantCount, this.data.variantTotal)
      });
    });
  },
  toggleBrands() { this.setData({ showBrands: !this.data.showBrands }); },
  open(e) {
    const item = this.data.items.find(entry => entry.id === e.currentTarget.dataset.id);
    if (!item) return;
    wx.navigateTo({ url: '/pages/detail/detail?id=' + encodeURIComponent(item.modelId) + '&item=' + encodeURIComponent(item.id) });
  },
  remove(e) {
    const item = this.data.items.find(entry => entry.id === e.currentTarget.dataset.id);
    if (!item || !getApp().store) return;
    wx.showModal({
      title: '删除这条收藏？',
      content: item.modelName + ' · ' + item.quantity + ' 把。删除后会重新计算收藏完成度。',
      confirmText: '删除记录',
      confirmColor: '#ab2424',
      success: result => {
        if (!result.confirm) return;
        ui.run(this, () => {
          getApp().store.removeItem(item.id);
          photos.removeUnreferenced(item.photos.map(photo=>photo.path), getApp().store.snapshot());
          this.refresh();
          wx.showToast({ title: '收藏记录已删除', icon: 'none' });
        });
      }
    });
  },
  imageError(e) {
    const itemIndex = this.data.items.findIndex(item => item.id === e.currentTarget.dataset.id);
    const photoIndex = Number(e.currentTarget.dataset.index);
    if (itemIndex < 0 || !this.data.items[itemIndex].photos[photoIndex]) return;
    this.setData({ ['items[' + itemIndex + '].photos[' + photoIndex + '].broken']: true });
  },
  preview(e) {
    const item = this.data.items.find(entry => entry.id === e.currentTarget.dataset.id);
    const selected = item && item.photos[Number(e.currentTarget.dataset.index)];
    if (!selected || selected.broken) return;
    const fs = wx.getFileSystemManager();
    Promise.all(item.photos.filter(photo => !photo.broken).map(photo => new Promise(resolve => {
      fs.access({ path: photo.path, success: () => resolve(photo.path), fail: () => resolve(null) });
    }))).then(paths => {
      const urls = paths.filter(Boolean);
      if (urls.indexOf(selected.path) < 0) {
        this.setData({ error: '这张照片已无法从本机读取，可进入收藏记录重新添加。' });
        return;
      }
      wx.previewImage({ current: selected.path, urls, fail: () => this.setData({ error: '照片预览失败，请重试或重新添加照片。' }) });
    }).catch(() => this.setData({ error: '照片暂时无法读取，收藏记录仍保留。' }));
  },
  createSet() { wx.navigateTo({ url: '/pages/collection-set/collection-set' }); },
  openSet(e) { wx.navigateTo({ url: '/pages/collection-set/collection-set?id=' + encodeURIComponent(e.currentTarget.dataset.id) }); },
  catalog() { wx.switchTab({ url: '/pages/brands/brands' }); }
});
