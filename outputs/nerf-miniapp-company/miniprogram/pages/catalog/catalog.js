const { models } = require('../../data/unified-catalog');
const { brands, getBrand } = require('../../data/brands');
const referenceImages = require('../../data/image-covers');
const catalog = require('../../core/multibrand-catalog');
const ui = require('../../utils/ui');
const share = require('../../utils/share');

const PAGE_SIZE = 24;
const SERIES_PAGE_SIZE = 8;
const PREVIEW_PER_SERIES = 4;
const KIND_LABELS = { dart: '软镖', round: '球形弹', missile: '泡棉火箭', arrow: '泡棉箭', disc: '飞盘', gel: '凝胶弹' };

function countFilters(filters) {
  return Object.keys(filters || {}).reduce((total, key) => total + (Array.isArray(filters[key]) ? filters[key].length : filters[key] && filters[key] !== 'all' ? 1 : 0), 0);
}

function coverFor(model) {
  return referenceImages[model.id] || null;
}

function ratingFor(modelId, snapshot) {
  const reviews = (snapshot.reviews || []).filter(review => review.modelId === modelId && Number.isFinite(review.currentScore));
  if (!reviews.length) return { value: 0, count: 0, label: '' };
  const value = reviews.reduce((total, review) => total + review.currentScore, 0) / reviews.length;
  return { value, count: reviews.length, label: value.toFixed(1) };
}

function card(model, snapshot) {
  const brand = getBrand(model.brandId);
  const ownedVariants = new Set(snapshot.items.filter(item => item.modelId === model.id && item.variantId).map(item => item.variantId)).size;
  const modes = (model.units || []).flatMap(unit => unit.modes || []);
  const power = Array.from(new Set(modes.map(mode => ui.label('power', mode.power)).filter(Boolean))).join(' / ');
  const rating = ratingFor(model.id, snapshot);
  return {
    id: model.id, name: model.name, englishName: model.englishName && model.englishName !== model.name ? model.englishName : '', series: model.series, releaseYear: model.releaseYear,
    yearLabel: model.releaseYear ? model.releaseYear + ' 年' : '年份待核',
    ammoLabel: model.ammo || KIND_LABELS[model.projectileKind] || '弹种待核',
    powerLabel: power,
    detailLabel: [model.ammo || KIND_LABELS[model.projectileKind] || '弹种待核', power].filter(Boolean).join(' · '),
    variantCount: (model.variants || []).length,
    owned: snapshot.items.some(item => item.modelId === model.id && item.quantity > 0), ownedVariants,
    rating: rating.value, ratingCount: rating.count, ratingLabel: rating.label,
    cover: coverFor(model), mark: brand.shortLabel, brandLabel: brand.shortLabel,
    brandClass: brand.className
  };
}

Page({
  data: {
    brand: getBrand('nerf'), brands, query: '', filters: {}, visibleCount: 0, groups: [], hasImageErrors: false, sortKey: 'series',
    filterCount: 0, resultCount: 0, storageError: '',
    activeSeries: '', activeSeriesLabel: '', focused: false, hasMore: false,
    collectionOptions: [{ value: 'all', label: '全部' }, { value: 'missing', label: '未拥有' }, { value: 'owned', label: '已拥有' }, { value: 'wanted', label: '想收' }]
  },
  onLoad(options) {
    const requested = options.brand && brands.some(brand => brand.id === options.brand) ? options.brand : (getApp().activeBrand || 'nerf');
    getApp().activeBrand = requested;
    this.failedCoverIds = new Set();
    this.limit = PAGE_SIZE;
    this.seriesLimit = SERIES_PAGE_SIZE;
    this.setData({ brand: getBrand(requested), query: (getApp().catalogQueryByBrand || {})[requested] || '' });
    share.enable();
  },
  onShow() { if (!this.limit) this.limit = PAGE_SIZE; if (!this.seriesLimit) this.seriesLimit = SERIES_PAGE_SIZE; this.refresh(); },
  refresh() {
    const app = getApp();
    const brandId = this.data.brand.id;
    const snapshot = ui.state();
    const filters = (app.filtersByBrand && app.filtersByBrand[brandId]) || {};
    const query = this.data.query || '';
    const matchedModels = catalog.filterBrandModels(models, brandId, filters, query, snapshot);
    const sortKey = this.data.sortKey || 'series';
    let scoped = matchedModels.slice();
    let activeSeriesLabel = this.data.activeSeriesLabel || '';
    if (this.data.activeSeries) scoped = matchedModels.filter(model => catalog.hierarchy(model).parent === activeSeriesLabel);
    if (sortKey === 'newest') scoped.sort((a, b) => (b.releaseYear || 0) - (a.releaseYear || 0) || a.name.localeCompare(b.name));
    if (sortKey === 'rating') scoped.sort((a, b) => {
      const aRating = ratingFor(a.id, snapshot);
      const bRating = ratingFor(b.id, snapshot);
      return bRating.value - aRating.value || bRating.count - aRating.count || (b.releaseYear || 0) - (a.releaseYear || 0) || a.name.localeCompare(b.name);
    });
    const flatMode = sortKey !== 'series';
    const focused = !!(this.data.activeSeries || query || countFilters(filters) || flatMode);
    const fullGroups = flatMode ? [] : catalog.groupBySeries(scoped);
    const visibleBaseGroups = focused ? fullGroups : fullGroups.slice(0, this.seriesLimit);
    const visibleModels = flatMode || focused ? scoped.slice(0, this.limit) : visibleBaseGroups.flatMap(group => group.items.slice(0, PREVIEW_PER_SERIES));
    const cardsById = new Map(visibleModels.map(model => {
      const view = card(model, snapshot);
      if (this.failedCoverIds && this.failedCoverIds.has(model.id)) view.cover = null;
      return [model.id, view];
    }));
    const visibleGroups = flatMode ? [{
      key: 'sorted-' + sortKey, label: '', count: scoped.length,
      visibleCount: visibleModels.length,
      subgroups: [{ key: 'sorted', label: '', count: scoped.length, items: visibleModels.map(model => cardsById.get(model.id)) }]
    }] : catalog.groupBySeries(visibleModels).map(group => {
      const full = fullGroups.find(item => item.key === group.key) || group;
      return {
        key: group.key, label: group.label, count: full.count, visibleCount: group.items.length,
        subgroups: group.subgroups.map(subgroup => ({ key: subgroup.key, label: subgroup.label, count: subgroup.count, items: subgroup.items.map(model => cardsById.get(model.id)) }))
      };
    });
    this.currentMatched = scoped;
    this.setData({
      filters, groups: visibleGroups, visibleCount: visibleModels.length, resultCount: scoped.length,
      storageError: app.storageError || '', filterCount: countFilters(filters), focused,
      activeSeriesLabel, hasMore: focused ? visibleModels.length < scoped.length : visibleBaseGroups.length < fullGroups.length
    });
    wx.setNavigationBarTitle({ title: this.data.brand.label });
  },
  switchBrand(e) {
    const id = e.currentTarget.dataset.brand;
    if (!brands.some(brand => brand.id === id) || id === this.data.brand.id) return;
    const app = getApp();
    app.activeBrand = id;
    this.limit = PAGE_SIZE;
    this.seriesLimit = SERIES_PAGE_SIZE;
    this.setData({ brand: getBrand(id), query: (app.catalogQueryByBrand || {})[id] || '', activeSeries: '', activeSeriesLabel: '' });
    this.refresh();
    if (wx.pageScrollTo) wx.pageScrollTo({ scrollTop: 0, duration: 0 });
  },
  search(e) {
    const app = getApp();
    app.catalogQueryByBrand = app.catalogQueryByBrand || {};
    app.catalogQueryByBrand[this.data.brand.id] = e.detail.value;
    this.limit = PAGE_SIZE;
    this.seriesLimit = SERIES_PAGE_SIZE;
    this.setData({ query: e.detail.value, activeSeries: '', activeSeriesLabel: '' });
    this.refresh();
  },
  quick(e) {
    const app = getApp();
    app.filtersByBrand = app.filtersByBrand || {};
    const current = Object.assign({}, app.filtersByBrand[this.data.brand.id] || {});
    current[e.currentTarget.dataset.key] = e.currentTarget.dataset.value;
    app.filtersByBrand[this.data.brand.id] = current;
    this.limit = PAGE_SIZE;
    this.seriesLimit = SERIES_PAGE_SIZE;
    this.setData({ activeSeries: '', activeSeriesLabel: '' });
    this.refresh();
  },
  sort(e) {
    const sortKey = e.currentTarget.dataset.sort;
    if (!['series', 'newest', 'rating'].includes(sortKey) || sortKey === this.data.sortKey) return;
    this.limit = PAGE_SIZE;
    this.seriesLimit = SERIES_PAGE_SIZE;
    this.setData({ sortKey, activeSeries: '', activeSeriesLabel: '' });
    this.refresh();
  },
  clear() {
    const app = getApp();
    app.filtersByBrand[this.data.brand.id] = {};
    app.catalogQueryByBrand[this.data.brand.id] = '';
    this.limit = PAGE_SIZE;
    this.seriesLimit = SERIES_PAGE_SIZE;
    this.setData({ query: '', activeSeries: '', activeSeriesLabel: '' });
    this.refresh();
  },
  filters() { getApp().activeBrand = this.data.brand.id; wx.navigateTo({ url: '/pages/filters/filters?brand=' + encodeURIComponent(this.data.brand.id) }); },
  series(e) {
    const key = e.currentTarget.dataset.series;
    const group = catalog.groupBySeries(this.currentMatched || []).find(item => item.key === key);
    this.limit = PAGE_SIZE;
    this.seriesLimit = SERIES_PAGE_SIZE;
    this.setData({ activeSeries: key, activeSeriesLabel: group ? group.label : '' });
    this.refresh();
    if (wx.pageScrollTo) wx.pageScrollTo({ scrollTop: 650, duration: 0 });
  },
  allSeries() { this.limit = PAGE_SIZE; this.seriesLimit = SERIES_PAGE_SIZE; this.setData({ activeSeries: '', activeSeriesLabel: '' }); this.refresh(); },
  more() { if (this.data.focused) this.limit += PAGE_SIZE; else this.seriesLimit += SERIES_PAGE_SIZE; this.refresh(); },
  onReachBottom() { if (this.data.hasMore) this.more(); },
  open(e) { wx.navigateTo({ url: '/pages/detail/detail?id=' + encodeURIComponent(e.currentTarget.dataset.id) }); },
  retryImages() { this.failedCoverIds = new Set(); this.setData({ hasImageErrors: false }); this.refresh(); },
  imageError(e) {
    const id = e.currentTarget.dataset.id;
    if (!this.failedCoverIds) this.failedCoverIds = new Set();
    this.failedCoverIds.add(id);
    const groups = this.data.groups.map(group => Object.assign({}, group, { subgroups: group.subgroups.map(subgroup => Object.assign({}, subgroup, { items: subgroup.items.map(item => item.id === id ? Object.assign({}, item, { cover: null }) : item) })) }));
    this.setData({ groups, hasImageErrors: true });
  },
  onShareAppMessage() { return share.catalog(this.data.brand); },
  onShareTimeline() { return share.catalogTimeline(this.data.brand); },
  home() { wx.switchTab({ url: '/pages/brands/brands' }); },
  collection() { wx.switchTab({ url: '/pages/collection/collection' }); },
  forum() { wx.switchTab({ url: '/pages/forum/forum' }); },
  moreTab() { wx.switchTab({ url: '/pages/more/more' }); },
  about() { wx.navigateTo({ url: '/pages/about/about' }); }
});
