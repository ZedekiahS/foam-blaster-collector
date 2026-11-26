'use strict';

Page({
  data: { loading: true, error: '', nickname: '', avatarUrl: '', saving: false },
  onShow() { this.load(); },
  load() {
    this.setData({ loading: true, error: '' });
    return getApp().community.profile().then(profile => this.setData({ loading: false, nickname: profile.nickname, avatarUrl: profile.avatarUrl || '' })).catch(error => this.setData({ loading: false, error: error.message || '论坛资料加载失败。' }));
  },
  input(e) { this.setData({ nickname: e.detail.value }); },
  chooseAvatar(e) { if (e.detail && e.detail.avatarUrl) this.setData({ avatarUrl: e.detail.avatarUrl }); },
  save() {
    const nickname = String(this.data.nickname || '').trim();
    if (nickname.length < 2 || nickname.length > 16) { this.setData({ error: '昵称需为 2 至 16 个字。' }); return; }
    this.setData({ saving: true, error: '' });
    return getApp().community.saveProfile({ nickname, avatarUrl: this.data.avatarUrl }).then(profile => {
      this.setData({ nickname: profile.nickname, avatarUrl: profile.avatarUrl || '', saving: false });
      wx.showToast({ title: '资料已保存', icon: 'success' });
    }).catch(error => this.setData({ saving: false, error: error.message || '资料保存失败。' }));
  }
});
