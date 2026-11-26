'use strict';

Page({
  data: { wantedCount: 0, ownedCount: 0, storageError: '' },
  onShow() {
    const app = getApp();
    const snapshot = app.store ? app.store.snapshot() : { wanted: [], items: [] };
    this.setData({ wantedCount: snapshot.wanted.length, ownedCount: snapshot.items.length, storageError: app.storageError || '' });
  },
  wanted() { wx.navigateTo({ url: '/pages/wanted/wanted' }); },
  recognize() { wx.showToast({ title: '拍照识别即将开放', icon: 'none' }); },
  about() { wx.navigateTo({ url: '/pages/about/about' }); }
});
