const { brands } = require('../../data/brands');
const { meta } = require('../../data/unified-catalog');
const ui = require('../../utils/ui');
const share = require('../../utils/share');

Page({
  data: { brands: [], modelCount: 0, storageError: '' },
  onLoad() { share.enable(); },
  onShow() {
    const app = getApp();
    const snapshot = ui.state();
    const owned = new Set(snapshot.items.map(item => item.modelId));
    const wanted = new Set(snapshot.wanted);
    const cards = brands.map(brand => {
      const counts = meta.byBrand[brand.id] || { models: 0, variants: 0 };
      const modelIds = new Set((meta.modelIdsByBrand && meta.modelIdsByBrand[brand.id]) || []);
      const variantIds = new Set((meta.variantIdsByBrand && meta.variantIdsByBrand[brand.id]) || []);
      return Object.assign({}, brand, {
        modelCount: counts.mainModels == null ? counts.models : counts.mainModels,
        variantCount: counts.mainVariants == null ? counts.variants : counts.mainVariants,
        ownedCount: Array.from(owned).filter(id => modelIds.has(id)).length,
        wantedCount: Array.from(wanted).filter(id => variantIds.has(id)).length
      });
    });
    const modelCount = cards.reduce((total, brand) => total + brand.modelCount, 0);
    this.setData({ brands: cards, modelCount, storageError: app.storageError || '' });
  },
  open(e) {
    const brand = e.currentTarget.dataset.brand;
    if (!brands.some(item => item.id === brand)) return;
    getApp().activeBrand = brand;
    wx.navigateTo({ url: '/pages/catalog/catalog?brand=' + encodeURIComponent(brand) });
  },
  onShareAppMessage() { return share.home(); },
  onShareTimeline() { const card=share.home();return { title: card.title, imageUrl: card.imageUrl }; }
});
