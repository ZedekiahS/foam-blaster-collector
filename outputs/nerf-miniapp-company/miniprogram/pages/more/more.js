'use strict';

Page({
  data: { wantedCount: 0, ownedCount: 0, storageError: '', profile: { nickname: '玩家', avatarUrl: '', isAdmin: false } },
  onShow() {
    const app = getApp();
    const snapshot = app.store ? app.store.snapshot() : { wanted: [], items: [] };
    this.setData({ wantedCount: snapshot.wanted.length, ownedCount: snapshot.items.length, storageError: app.storageError || '' });
    return app.community.profile().then(profile => this.setData({ profile })).catch(() => null);
  },
  wanted() { wx.navigateTo({ url: '/pages/wanted/wanted' }); },
  recognize() { wx.showToast({ title: '拍照识别即将开放', icon: 'none' }); },
  forumProfile() { wx.navigateTo({ url: '/pages/community-profile/community-profile' }); },
  communityAdmin() { wx.navigateTo({ url: '/pages/community-admin/community-admin' }); },
  about() { wx.navigateTo({ url: '/pages/about/about' }); }
});
