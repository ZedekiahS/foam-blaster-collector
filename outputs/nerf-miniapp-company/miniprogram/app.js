const { models } = require('./data/unified-catalog');
const { createStore } = require('./core/store');
const { createPublicReviews } = require('./core/public-reviews');
const { createCommunity } = require('./core/community');

App({
  filters: {},
  filtersByBrand: {},
  catalogQueryByBrand: {},
  activeBrand: 'nerf',
  store: null,
  publicReviews: null,
  community: null,
  storageError: '',
  onLaunch() {
    if (wx.cloud && typeof wx.cloud.init === 'function') wx.cloud.init({ traceUser: true });
    this.publicReviews = createPublicReviews();
    this.community = createCommunity();
    try {
      this.store = createStore({
        get(key) { const value = wx.getStorageSync(key); return value === '' ? undefined : value; },
        set(key, value) { wx.setStorageSync(key, value); }
      }, models);
    } catch (error) {
      this.storageError = '本机记录读取失败，原数据已保留。请重新打开小程序后再试。';
    }
  }
});
