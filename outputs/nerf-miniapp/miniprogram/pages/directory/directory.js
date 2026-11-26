'use strict';

const { models } = require('../../data/unified-catalog');
const { brands, getBrand } = require('../../data/brands');
const catalog = require('../../core/multibrand-catalog');
const ui = require('../../utils/ui');

const PREVIEW_LIMIT = 8;

function text(value) { return String(value == null ? '' : value).normalize('NFKC').toLowerCase(); }
function searchText(model) {
  return text([model.name, model.englishName, model.series, model.ammo, model.releaseYear].concat(model.aliases || [])
    .concat((model.variants || []).flatMap(variant => [variant.name, variant.productCode])).join(' '));
}
function hasValue(value) { return Array.isArray(value) ? value.length > 0 : value != null && value !== '' && value !== 'all'; }
function otherFilterCount(filters) {
  return Object.keys(filters || {}).filter(key => key !== 'series' && key !== 'releaseYear' && hasValue(filters[key])).length;
}

Page({
  data: {
    brand: getBrand('nerf'), brands, query: '', count: 0, preview: [], remaining: 0,
    hasCriteria: false, otherFilterCount: 0,
    seriesOptions: ['全部系列'], seriesIndex: 0,
    yearOptions: ['全部年份'], yearIndex: 0
  },
  onLoad(options) {
    this.loadBrand(options.brand || getApp().activeBrand || 'nerf', Object.prototype.hasOwnProperty.call(options, 'q') ? options.q : null);
  },
  loadBrand(id, queryOverride) {
    const app = getApp();
    this.brandId = id;
    app.activeBrand = id;
    app.filtersByBrand = app.filtersByBrand || {};
    app.catalogQueryByBrand = app.catalogQueryByBrand || {};
    this.draft = JSON.parse(JSON.stringify(app.filtersByBrand[id] || {}));
    const scoped = models.filter(model => model.brandId === id && model.projectileKind !== 'gel');
    const seriesOptions = ['全部系列'].concat(catalog.distinct(scoped, 'series').sort((a, b) => String(a).localeCompare(String(b))));
    const yearOptions = ['全部年份'].concat(catalog.distinct(scoped, 'releaseYear').sort((a, b) => b - a).map(String));
    const query = queryOverride == null ? app.catalogQueryByBrand[id] || '' : queryOverride;
    const seriesIndex = this.draft.series ? Math.max(0, seriesOptions.indexOf(this.draft.series)) : 0;
    const yearIndex = this.draft.releaseYear ? Math.max(0, yearOptions.indexOf(String(this.draft.releaseYear))) : 0;
    this.setData({ brand: getBrand(id), query, seriesOptions, seriesIndex, yearOptions, yearIndex });
    wx.setNavigationBarTitle({ title: getBrand(id).shortLabel + ' 查找' });
    this.refresh();
  },
  refresh() {
    const query = text(this.data.query).trim();
    this.draft.series = this.data.seriesIndex ? this.data.seriesOptions[this.data.seriesIndex] : '';
    this.draft.releaseYear = this.data.yearIndex ? this.data.yearOptions[this.data.yearIndex] : '';
    const matched = catalog.filterBrandModels(models, this.brandId, this.draft, query, ui.state())
      .filter(model => !query || searchText(model).includes(query));
    const extras = otherFilterCount(this.draft);
    const hasCriteria = !!(query || this.data.seriesIndex || this.data.yearIndex || extras);
    const preview = hasCriteria ? matched.slice(0, PREVIEW_LIMIT).map(model => ({
      id: model.id,
      name: model.name,
      series: model.series,
      yearLabel: model.releaseYear ? model.releaseYear + ' 年' : '年份待核'
    })) : [];
    this.setData({ count: matched.length, preview, remaining: Math.max(0, matched.length - preview.length), hasCriteria, otherFilterCount: extras });
  },
  search(e) { this.setData({ query: e.detail.value }); this.refresh(); },
  series(e) { this.setData({ seriesIndex: Number(e.detail.value) }); this.refresh(); },
  year(e) { this.setData({ yearIndex: Number(e.detail.value) }); this.refresh(); },
  switchBrand(e) {
    const id = e.currentTarget.dataset.brand;
    if (!brands.some(brand => brand.id === id) || id === this.brandId) return;
    this.loadBrand(id, null);
  },
  saveDraft() {
    const app = getApp();
    app.filtersByBrand[this.brandId] = Object.assign({}, this.draft);
    app.catalogQueryByBrand[this.brandId] = this.data.query || '';
  },
  apply() { this.saveDraft(); wx.navigateBack(); },
  advanced() { this.saveDraft(); wx.navigateTo({ url: '/pages/filters/filters?brand=' + encodeURIComponent(this.brandId) }); },
  reset() {
    this.draft = {};
    this.setData({ query: '', seriesIndex: 0, yearIndex: 0 });
    this.refresh();
  },
  open(e) { wx.navigateTo({ url: '/pages/detail/detail?id=' + encodeURIComponent(e.currentTarget.dataset.id) }); }
});
