'use strict';

const APP_NAME = '软弹收藏家';
// Always use a public packaged cover. Default screenshots may contain local notes/photos.
const IMAGE_URL = '/assets/arena-hero.jpg';

function enable() {
  if (typeof wx !== 'undefined' && typeof wx.showShareMenu === 'function') {
    wx.showShareMenu({ menus: ['shareAppMessage', 'shareTimeline'] });
  }
}

function home() {
  return { title: APP_NAME + '｜软弹发射器图鉴', path: '/pages/brands/brands', imageUrl: IMAGE_URL };
}

function catalog(brand) {
  const label = brand && (brand.shortLabel || brand.label) || '软弹发射器';
  const id = brand && brand.id || 'nerf';
  return { title: label + ' 图鉴｜' + APP_NAME, path: '/pages/catalog/catalog?brand=' + encodeURIComponent(id), imageUrl: IMAGE_URL };
}

function catalogTimeline(brand) {
  const data = catalog(brand);
  return { title: data.title, query: data.path.split('?')[1] || '', imageUrl: data.imageUrl };
}

function detail(model) {
  const id = model && model.id || '';
  const name = model && model.name || '型号详情';
  return { title: name + '｜' + APP_NAME, path: '/pages/detail/detail?id=' + encodeURIComponent(id) + '&tab=info', imageUrl: IMAGE_URL };
}

function detailTimeline(model) {
  const data = detail(model);
  return { title: data.title, query: data.path.split('?')[1] || '', imageUrl: data.imageUrl };
}

module.exports = { enable, home, catalog, catalogTimeline, detail, detailTimeline };
