'use strict';

const { filterModels } = require('./catalog');

function text(value) {
  return value == null ? '' : String(value).normalize('NFKC').toLowerCase();
}

function slug(value) {
  return text(value).replace(/[^a-z0-9\u4e00-\u9fff]+/g, '-').replace(/^-|-$/g, '') || 'other';
}

function collectionItems(snapshot, models) {
  const byVariant = new Map();
  models.forEach(model => (model.variants || []).forEach(variant => byVariant.set(variant.id, model.id)));
  return (snapshot.items || []).concat((snapshot.wanted || []).map(variantId => {
    const modelId = byVariant.get(variantId);
    return modelId ? { modelId, variantId, quantity: 0, wanted: true } : null;
  }).filter(Boolean));
}

function seriesParent(model) {
  if (model.parentSeries) return model.parentSeries;
  const series = model.series || '系列待整理';
  if (model.brandId === 'nerf' && /rival/i.test(series)) return 'RIVAL';
  if (model.brandId === 'dart-zone' && /pro|max/i.test(series)) return 'Dart Zone Pro / Max';
  if (model.brandId === 'xshot') {
    if (/chaos/i.test(series)) return 'Chaos';
    if (/horrorfire|insanity/i.test(series)) return 'Insanity';
    if (/\bpro\b/i.test(series)) return 'Pro Series';
    if (/skins/i.test(series)) return 'Skins';
    if (/dino attack/i.test(series)) return 'Dino Attack';
    if (/blastercorn/i.test(series)) return 'Blastercorn';
    if (/bug attack/i.test(series)) return 'Bug Attack';
    if (/excel/i.test(series)) return 'Excel';
    if (/xshot/i.test(series)) return '早期 XSHOT';
  }
  return series;
}

function hierarchy(model) {
  const parent = seriesParent(model);
  let child = model.subseries || (parent === model.series ? '' : model.series);
  if (model.brandId === 'xshot' && child) {
    const parentWords = parent.toLowerCase().split(/\s+/);
    const labels = child.split(/\s*\/\s*/).filter(label => {
      const value = label.toLowerCase();
      return value !== 'xshot' && value !== 'x-shot' && !parentWords.includes(value) && !(parent === 'Pro Series' && value === 'pro');
    });
    child = labels.join(' / ');
  }
  return { parent, child };
}

function filterBrandModels(models, brandId, filters, query, snapshot) {
  const scoped = models.filter(model => model.brandId === brandId && (filters.projectileKind === 'gel' || model.projectileKind !== 'gel'));
  const base = Object.assign({}, filters, { q: query || '' });
  delete base.projectileKind;
  let result = filterModels(scoped, base, collectionItems(snapshot || { items: [], wanted: [] }, models));
  if (filters.projectileKind) result = result.filter(model => (model.projectileKinds || [model.projectileKind]).includes(filters.projectileKind));
  return result;
}

// Reuse the list's exact rules on the tapped model only, including region arrays,
// unknown values and queries that match just one edition's product code.
function detailVariant(model, filters, query, snapshot) {
  const byVariant = filters.region || filters.trigger;
  const wanted = filters.collection === 'wanted';
  if (!byVariant && !wanted && !query) return '';
  const items = collectionItems(snapshot, [model]);
  const criteria = Object.assign({}, filters, { q: query });
  const matches = model.variants.filter(variant =>
    filterModels([Object.assign({}, model, { variants: [variant] })], criteria, items).length
  ).map(variant => variant.id);
  if (!byVariant && !wanted && matches.length === model.variants.length) return '';
  const recorded = items.find(item => item.modelId === model.id && matches.includes(item.variantId) && (!wanted || item.wanted));
  return recorded ? recorded.variantId : matches[0];
}

function groupBySeries(models) {
  const parents = new Map();
  models.forEach(model => {
    const level = hierarchy(model);
    const parentKey = slug(level.parent);
    if (!parents.has(parentKey)) parents.set(parentKey, { key: parentKey, label: level.parent, items: [], subgroups: new Map() });
    const group = parents.get(parentKey);
    group.items.push(model);
    const childLabel = level.child || level.parent;
    const childKey = slug(parentKey + '-' + childLabel);
    if (!group.subgroups.has(childKey)) group.subgroups.set(childKey, { key: childKey, label: childLabel, items: [] });
    group.subgroups.get(childKey).items.push(model);
  });
  return Array.from(parents.values()).map(group => ({
    key: group.key,
    label: group.label,
    count: group.items.length,
    items: group.items,
    subgroups: Array.from(group.subgroups.values()).map(subgroup => Object.assign(subgroup, { count: subgroup.items.length }))
  }));
}

function distinct(models, key) {
  return Array.from(new Set(models.map(model => model[key]).filter(value => value !== null && value !== undefined && value !== '')));
}

module.exports = { filterBrandModels, detailVariant, groupBySeries, hierarchy, distinct, collectionItems };
