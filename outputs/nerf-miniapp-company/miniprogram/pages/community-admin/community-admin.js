'use strict';

const ui = require('../../utils/ui');

function reportView(report) {
  return Object.assign({}, report, {
    typeLabel: report.targetType === 'review' ? '型号评价' : report.targetType === 'reply' ? '回复' : '主题',
    dateLabel: report.date ? ui.dateText(report.date) : ''
  });
}

Page({
  data: { loading: true, error: '', reports: [], handling: '' },
  onShow() { this.load(); },
  load() {
    this.setData({ loading: true, error: '' });
    return getApp().community.moderationList().then(result => this.setData({ loading: false, reports: (result.reports || []).map(reportView) })).catch(error => this.setData({ loading: false, error: error.message || '无法加载举报。' }));
  },
  decide(e) {
    if (this.data.handling) return;
    const reportId = e.currentTarget.dataset.id;
    const decision = e.currentTarget.dataset.decision;
    const targetType = e.currentTarget.dataset.type;
    const remove = decision === 'remove';
    wx.showModal({ title: remove ? '移除被举报内容？' : '忽略这次举报？', content: remove ? '内容会停止公开显示。' : '内容会继续公开显示。', success: result => {
      if (!result.confirm || this.data.handling) return;
      this.setData({ handling: reportId, error: '' });
      getApp().community.moderate({ reportId, decision, targetType }).then(value => {
        this.setData({ handling: '', reports: (value.reports || []).map(reportView) });
        wx.showToast({ title: remove ? '内容已移除' : '举报已忽略', icon: 'none' });
      }).catch(error => this.setData({ handling: '', error: error.message || '处理失败。' }));
    } });
  }
});
