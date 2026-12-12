'use strict';

const AVATAR_NOTES = {
  pending: '新头像审核中，通过后才会在论坛公开显示。',
  rejected: '新头像未通过内容审核，论坛仍显示原头像。请换一张。',
  failed: '新头像未能完成审核，请重新选择后保存。'
};

// While a new avatar is being checked the owner sees it here; others still see the approved one.
function profileData(profile) {
  return { nickname: profile.nickname, avatarUrl: profile.pendingAvatarUrl || profile.avatarUrl || '', avatarNote: AVATAR_NOTES[profile.avatarStatus] || '', avatarChanged: false };
}

Page({
  data: { loading: true, loadError: '', error: '', nickname: '', avatarUrl: '', avatarNote: '', avatarChanged: false, saving: false },
  onShow() { this.load(); },
  load() {
    this.setData({ loading: true, loadError: '', error: '' });
    return getApp().community.profile().then(profile => this.setData(Object.assign({ loading: false }, profileData(profile)))).catch(error => this.setData({ loading: false, loadError: error.message || '论坛资料加载失败。' }));
  },
  input(e) { this.setData({ nickname: e.detail.value }); },
  chooseAvatar(e) { if (e.detail && e.detail.avatarUrl) this.setData({ avatarUrl: e.detail.avatarUrl, avatarNote: '', avatarChanged: true }); },
  save() {
    const nickname = String(this.data.nickname || '').trim();
    if (nickname.length < 2 || nickname.length > 16) { this.setData({ error: '昵称需为 2 至 16 个字。' }); return; }
    this.setData({ saving: true, error: '' });
    return getApp().community.saveProfile({ nickname, avatarUrl: this.data.avatarUrl, avatarChanged: this.data.avatarChanged }).then(profile => {
      this.setData(Object.assign({ saving: false }, profileData(profile)));
      if (profile.avatarStatus === 'pending') wx.showToast({ title: '已保存，头像审核中', icon: 'none' });
      else wx.showToast({ title: '资料已保存', icon: 'success' });
    }).catch(error => this.setData({ saving: false, error: error.message || '资料保存失败。' }));
  }
});
