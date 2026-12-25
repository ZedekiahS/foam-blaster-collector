const { models } = require('../../data/unified-catalog');
const { facets } = require('../../data/facets');
const { getBrand } = require('../../data/brands');
const catalog = require('../../core/multibrand-catalog');
const ui = require('../../utils/ui');

const KIND_LABELS = { dart: '软镖', round: '球形弹', missile: '泡棉火箭', arrow: '泡棉箭', disc: '飞盘', gel: '凝胶弹' };

const COLLECTION_OPTIONS = [{ value: '', label: '全部' }, { value: 'missing', label: '未拥有' }, { value: 'owned', label: '已拥有' }, { value: 'wanted', label: '想收' }];
const HIDDEN_FACETS = new Set(['series', 'ammo', 'year']);

// Offer only the options that at least one model of this brand can match, and no group that is all unknown.
function usableFacets(brandModels, brandId) {
  return facets.filter(facet => !HIDDEN_FACETS.has(facet.key)).map(facet => ({
    key: facet.key, label: facet.label,
    options: facet.options.filter(option => option.value && catalog.filterBrandModels(brandModels, brandId, { [facet.key]: option.value }, '').length)
  })).filter(facet => facet.options.some(option => option.value !== 'unknown'));
}

Page({
  data: { collectionOptions: COLLECTION_OPTIONS,  brand: getBrand('nerf'), groups: [], count: 0, yearOptions: ['全部年份'], yearIndex: 0, seriesOptions: ['全部系列'], seriesIndex: 0, projectileOptions: [] },
  onLoad(options) {
    this.brandId = options.brand || getApp().activeBrand || 'nerf';
    getApp().activeBrand = this.brandId;
    const brandModels = models.filter(model => model.brandId === this.brandId && model.projectileKind !== 'gel');
    this.facets = usableFacets(brandModels, this.brandId);
    const yearOptions = ['全部年份'].concat(catalog.distinct(brandModels, 'releaseYear').sort((a, b) => b - a).map(String));
    const seriesOptions = ['全部系列'].concat(catalog.distinct(brandModels, 'series').sort((a, b) => String(a).localeCompare(String(b))));
    const app = getApp();
    app.filtersByBrand = app.filtersByBrand || {};
    this.draft = JSON.parse(JSON.stringify(app.filtersByBrand[this.brandId] || {}));
    const yearIndex = this.draft.releaseYear ? Math.max(0, yearOptions.indexOf(String(this.draft.releaseYear))) : 0;
    const seriesIndex = this.draft.series ? Math.max(0, seriesOptions.indexOf(this.draft.series)) : 0;
    const projectileOptions = Array.from(new Set(brandModels.flatMap(model => model.projectileKinds || [model.projectileKind]))).filter(value => value !== 'gel').map(value => ({ value, label: KIND_LABELS[value] || value }));
    this.setData({ brand: getBrand(this.brandId), yearOptions, yearIndex, seriesOptions, seriesIndex, projectileOptions });
    wx.setNavigationBarTitle({ title: getBrand(this.brandId).shortLabel + ' 筛选' });
    this.refresh();
  },
  refresh() {
    const groups = this.facets.map(facet => ({
      key: facet.key,
      label: facet.label,
      options: [{ value: '', label: '不限' }].concat(facet.options).map(option => Object.assign({}, option, {
        active: facet.key === 'features' ? option.value ? (this.draft.features || []).includes(option.value) : !(this.draft.features || []).length : (this.draft[facet.key] || '') === option.value
      }))
    }));
    const query = ((getApp().catalogQueryByBrand || {})[this.brandId]) || '';
    const count = catalog.filterBrandModels(models, this.brandId, this.draft, query, ui.state()).length;
    this.setData({ groups, count, filters: Object.assign({}, this.draft), draftProjectile: this.draft.projectileKind || '' });
  },
  releaseYear(e) {
    const yearIndex = Number(e.detail.value);
    this.draft.releaseYear = yearIndex ? this.data.yearOptions[yearIndex] : '';
    this.setData({ yearIndex });
    this.refresh();
  },
  series(e) {
    const seriesIndex = Number(e.detail.value);
    this.draft.series = seriesIndex ? this.data.seriesOptions[seriesIndex] : '';
    this.setData({ seriesIndex });
    this.refresh();
  },
  projectile(e) {
    const value = e.currentTarget.dataset.value;
    this.draft.projectileKind = this.draft.projectileKind === value ? '' : value;
    this.refresh();
  },
  choose(e) {
    const { key, value } = e.currentTarget.dataset;
    if (key === 'features') {
      const selected = this.draft.features || [];
      this.draft.features = !value ? [] : selected.includes(value) ? selected.filter(item => item !== value) : selected.concat(value);
    } else this.draft[key] = value;
    this.refresh();
  },
  reset() { this.draft = {}; this.setData({ yearIndex: 0, seriesIndex: 0 }); this.refresh(); },
  apply() { getApp().filtersByBrand[this.brandId] = this.draft; wx.navigateBack(); }
});
