const { models } = require('./data/unified-catalog');
const { createStore } = require('./core/store');

App({
  filters: {},
  filtersByBrand: {},
  catalogQueryByBrand: {},
  activeBrand: 'nerf',
  store: null,
  storageError: '',
  onLaunch() {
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
