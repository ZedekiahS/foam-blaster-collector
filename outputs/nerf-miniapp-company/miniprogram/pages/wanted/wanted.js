const { models } = require('../../data/unified-catalog');
const { getBrand } = require('../../data/brands');
const ui = require('../../utils/ui');

Page({
  data: { ready: false, storageError: '', error: '', entries: [] },
  onShow() { this.refresh(); },
  refresh() {
    const app = getApp();
    if (!app.store) {
      this.setData({ ready: false, storageError: app.storageError || '本机记录暂时无法读取。' });
      return;
    }
    ui.run(this, () => {
      const snapshot = app.store.snapshot();
      const entries = snapshot.wanted.map(id => {
        const model = models.find(entry => entry.variants.some(variant => variant.id === id));
        if (!model) return null;
        const variant = model.variants.find(entry => entry.id === id);
        const brand = getBrand(model.brandId);
        return {
          id, modelId: model.id, modelName: model.name, seriesName: model.series,
          brandLabel: brand.shortLabel, brandClass: brand.className,
          variantName: variant.name, productCode: variant.productCode,
          ammoLabel: ui.label('ammo', model.ammo),
          owned: snapshot.items.some(item => item.variantId === id)
        };
      }).filter(Boolean);
      this.setData({ ready: true, storageError: '', entries });
    });
  },
  open(e) {
    const entry = this.data.entries.find(item => item.id === e.currentTarget.dataset.id);
    if (!entry) return;
    wx.navigateTo({ url: '/pages/detail/detail?id=' + encodeURIComponent(entry.modelId) + '&variant=' + encodeURIComponent(entry.id) });
  },
  remove(e) {
    const id = e.currentTarget.dataset.id;
    if (!getApp().store || !this.data.entries.some(entry => entry.id === id)) return;
    ui.run(this, () => {
      getApp().store.toggleWanted(id);
      this.refresh();
      wx.showToast({ title: '已从想收清单移除', icon: 'none' });
    });
  },
  catalog() { wx.switchTab({ url: '/pages/brands/brands' }); }
});
