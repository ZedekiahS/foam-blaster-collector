'use strict';

function call(method, options) {
  return new Promise((resolve, reject) => method(Object.assign({}, options, { success: resolve, fail: reject })));
}

Page({
  data: { photo: '', choosing: false, error: '' },
  choose() {
    this.setData({ choosing: true, error: '' });
    const authorize = typeof wx.requirePrivacyAuthorize === 'function' ? call(wx.requirePrivacyAuthorize.bind(wx), {}) : Promise.resolve();
    return authorize.then(() => call(wx.chooseMedia.bind(wx), { count: 1, mediaType: ['image'], sourceType: ['camera', 'album'], sizeType: ['compressed'] }))
      .then(result => this.setData({ photo: result.tempFiles && result.tempFiles[0] ? result.tempFiles[0].tempFilePath : '', choosing: false }))
      .catch(error => this.setData({ choosing: false, error: error.message || '照片选择失败，请重试。' }));
  },
  clear() { this.setData({ photo: '', error: '' }); }
});
