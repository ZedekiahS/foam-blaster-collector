const { models } = require('../../data/unified-catalog');
const { brands, getBrand } = require('../../data/brands');
const ListCovers = require('../../utils/list-covers');
const catalog = require('../../core/multibrand-catalog');
const ui = require('../../utils/ui');
const share = require('../../utils/share');

const PAGE_SIZE = 24;
const SERIES_PAGE_SIZE = 8;
const PREVIEW_PER_SERIES = 4;
const SORT_STORAGE_KEY = 'nerf-atlas.catalog-sort.v1';
const SORT_KEYS = ['series', 'images', 'newest', 'rating'];
const KIND_LABELS = { dart: '软镖', round: '球形弹', missile: '泡棉火箭', arrow: '泡棉箭', disc: '飞盘', gel: '凝胶弹' };

function countFilters(filters) {
  return Object.keys(filters || {}).reduce((total, key) => total + (Array.isArray(filters[key]) ? filters[key].length : filters[key] && filters[key] !== 'all' ? 1 : 0), 0);
}

// An empty "owned" or "wanted" list usually means nothing is recorded yet, not a bad search.
function emptyState(brand, filters, snapshot) {
  const owned = filters.collection === 'owned';
  if (owned || filters.collection === 'wanted') {
    const status = owned ? '已拥有' : '想收';
    if (!catalog.filterBrandModels(models, brand.id, { collection: filters.collection }, '', snapshot).length) return {
      title: owned ? '还没有收藏 ' + brand.shortLabel + ' 型号' : '还没有想收的 ' + brand.shortLabel + ' 型号',
      copy: '打开一个型号，点「' + (owned ? '记入收藏' : '加入想收') + '」后会显示在这里。', action: '查看全部型号'
    };
    return { title: '没找到匹配的型号', copy: '现在只显示「' + status + '」的型号，可以清空条件再试。', action: '清空搜索与筛选' };
  }
  return { title: '没找到匹配的型号', copy: '可以调整搜索词或筛选条件。', action: '清空搜索与筛选' };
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
    mark: brand.shortLabel, brandLabel: brand.shortLabel,
    brandClass: brand.className
  };
}

Page({
  data: {
    brand: getBrand('nerf'), brands, query: '', filters: {}, visibleCount: 0, groups: [], hasImageErrors: false, sortKey: 'images',
    filterCount: 0, resultCount: 0, storageError: '', emptyState: null,
    activeSeries: '', activeSeriesLabel: '', focused: false, hasMore: false,
    collectionOptions: [{ value: 'all', label: '全部' }, { value: 'missing', label: '未拥有' }, { value: 'owned', label: '已拥有' }, { value: 'wanted', label: '想收' }]
  },
  onLoad(options) {
    const app = getApp();
    const requested = options.brand && brands.some(brand => brand.id === options.brand) ? options.brand : (app.activeBrand || 'nerf');
    app.activeBrand = requested;
    let sortKey = app.catalogSort;
    if (!sortKey) {
      try { sortKey = wx.getStorageSync(SORT_STORAGE_KEY); }
      catch { wx.showToast({ title: '排序读取失败，已用有图优先', icon: 'none' }); }
    }
    this.covers = new ListCovers();
    this.limit = PAGE_SIZE;
    this.seriesLimit = SERIES_PAGE_SIZE;
    this.setData({
      brand: getBrand(requested), query: (app.catalogQueryByBrand || {})[requested] || '',
      sortKey: SORT_KEYS.includes(sortKey) ? sortKey : 'images'
    });
    share.enable();
  },
  onShow() { if (!this.limit) this.limit = PAGE_SIZE; if (!this.seriesLimit) this.seriesLimit = SERIES_PAGE_SIZE; this.refresh(); },
  refresh(append = false) {
    const app = getApp();
    const brandId = this.data.brand.id;
    const snapshot = ui.state();
    this.covers.sync(snapshot.items);
    const filters = (app.filtersByBrand && app.filtersByBrand[brandId]) || {};
    const query = this.data.query || '';
    const sortKey = this.data.sortKey;
    // Paging must not reorder cards as their images finish loading or fail.
    const keepOrder = append && sortKey === 'images';
    let scoped = keepOrder ? this.currentMatched : catalog.filterBrandModels(models, brandId, filters, query, snapshot);
    let activeSeriesLabel = this.data.activeSeriesLabel || '';
    if (this.data.activeSeries) scoped = scoped.filter(model => catalog.hierarchy(model).parent === activeSeriesLabel);
    if (sortKey === 'images' && !keepOrder) scoped.sort((a, b) => this.covers.priority(a.id) - this.covers.priority(b.id));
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
      const view = Object.assign(card(model, snapshot), this.covers.card(model.id));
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
    this.coverPaths = new Map();
    visibleGroups.forEach((group, g) => group.subgroups.forEach((subgroup, s) => {
      subgroup.items.forEach((item, i) => {
        this.coverPaths.set(item.id, `groups[${g}].subgroups[${s}].items[${i}]`);
      });
    }));
    this.currentMatched = scoped;
    this.setData({
      filters, groups: visibleGroups, visibleCount: visibleModels.length, resultCount: scoped.length,
      hasImageErrors: visibleModels.some(model => this.covers.canRetry(model.id)),
      storageError: app.storageError || '', filterCount: countFilters(filters), focused,
      emptyState: visibleModels.length ? null : emptyState(this.data.brand, filters, snapshot),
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
  search(e) { this.updateQuery(e.detail.value); },
  clearSearch() { this.updateQuery(''); },
  updateQuery(query) {
    const app = getApp();
    app.catalogQueryByBrand = app.catalogQueryByBrand || {};
    app.catalogQueryByBrand[this.data.brand.id] = query;
    this.limit = PAGE_SIZE;
    this.seriesLimit = SERIES_PAGE_SIZE;
    this.setData({ query, activeSeries: '', activeSeriesLabel: '' });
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
    if (!SORT_KEYS.includes(sortKey) || sortKey === this.data.sortKey) return;
    getApp().catalogSort = sortKey;
    try { wx.setStorageSync(SORT_STORAGE_KEY, sortKey); }
    catch { wx.showToast({ title: '排序未保存，仅本次有效', icon: 'none' }); }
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
    if (wx.pageScrollTo) wx.pageScrollTo({ selector: '#catalog-heading', duration: 0 });
  },
  allSeries() { this.limit = PAGE_SIZE; this.seriesLimit = SERIES_PAGE_SIZE; this.setData({ activeSeries: '', activeSeriesLabel: '' }); this.refresh(); },
  more() { if (this.data.focused) this.limit += PAGE_SIZE; else this.seriesLimit += SERIES_PAGE_SIZE; this.refresh(true); },
  onReachBottom() { if (this.data.hasMore) this.more(); },
  open(e) {
    const id = e.currentTarget.dataset.id;
    const model = this.currentMatched.find(entry => entry.id === id);
    if (!model) return;
    const variant = catalog.detailVariant(model, this.data.filters, this.data.query, ui.state());
    wx.navigateTo({ url: '/pages/detail/detail?id=' + encodeURIComponent(id) + (variant ? '&variant=' + encodeURIComponent(variant) : '') });
  },
  retryImages() {
    if (!this.data.hasImageErrors) return;
    const changes = { hasImageErrors: false };
    for (const [id, path] of this.coverPaths) this.covers.retry(id, path, changes);
    this.setData(changes);
  },
  imageError(e) { this.updateCover(e, false); },
  imageLoaded(e) { this.updateCover(e, true); },
  updateCover(e, loaded) {
    const path = this.coverPaths.get(e.currentTarget.dataset.id);
    if (!path) return;
    const changes = this.covers.result(e, path, loaded);
    if (changes) this.setData(changes);
  },
  onShareAppMessage() { return share.catalog(this.data.brand); },
  onShareTimeline() { return share.catalogTimeline(this.data.brand); },
  home() { wx.switchTab({ url: '/pages/brands/brands' }); },
  collection() { wx.switchTab({ url: '/pages/collection/collection' }); },
  forum() { wx.switchTab({ url: '/pages/forum/forum' }); },
  moreTab() { wx.switchTab({ url: '/pages/more/more' }); },
  about() { wx.navigateTo({ url: '/pages/about/about' }); }
});
