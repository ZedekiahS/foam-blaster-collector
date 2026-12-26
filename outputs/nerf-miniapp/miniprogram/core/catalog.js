const { facets } = require('../data/facets');

const modeKeys = ['ammo', 'power', 'priming', 'feed', 'loading', 'firing', 'projectiles'];
// Exact, single-mode source values. Compound descriptions need a curated unit.
const snapshotPriming = { '泵动上膛':'pump', '栓动上膛':'bolt', '滑套上膛':'slide', '击锤上膛':'hammer', '杠杆上膛':'lever', '拉杆上膛':'pull_handle', '直拉上膛':'pull_handle', 'Bow-action':'bow_draw', '折管装填':'break', '加速扳机':'motor' };
const snapshotFiring = { '半自动':'semi_auto', '全自动':'full_auto' };
const labels = {};
facets.forEach(function (facet) {
  labels[facet.key] = {};
  facet.options.forEach(function (option) { labels[facet.key][option.value] = option.label; });
});

function text(value) {
  return value == null ? '' : String(value).normalize('NFKC').toLowerCase();
}

function matchesValue(actual, selected) {
  if (selected == null || selected === '') return true;
  if (Array.isArray(actual)) return actual.includes(selected);
  if (selected === 'unknown') return actual == null || actual === '' || actual === 'unknown';
  return actual === selected;
}

function matchesYear(actual, selected) {
  if (selected == null || selected === '') return true;
  const unknown = actual == null || actual === '' || actual === 'unknown';
  if (selected === 'unknown') return unknown;
  if (unknown) return false;
  const year = Number(actual);
  if (!Number.isFinite(year)) return false;
  if (selected === 'before2010') return year < 2010;
  if (selected === '2010s') return year >= 2010 && year < 2020;
  if (selected === '2020s') return year >= 2020;
  return false;
}

// People type "cs6" or "rev6" for CS-6 and REV-6, so hyphens and apostrophes never decide a match.
function withoutHyphens(value) {
  return value.replace(/[-\u2010-\u2015'\u2019]/g, '');
}

function searchTokens(query) {
  return text(query).split(/\s+/).filter(Boolean);
}

function matchesText(words, tokens) {
  if (!tokens.length) return true;
  const haystack = text(words.join(' '));
  let plain;
  return tokens.every(function (token) {
    if (haystack.includes(token)) return true;
    const plainToken = withoutHyphens(token);
    if (!plainToken) return false;
    if (plain === undefined) plain = withoutHyphens(haystack);
    return plain.includes(plainToken);
  });
}

function facetText(key, value) {
  const known = labels[key] || {};
  return text(value) + ' ' + text(known[value == null ? 'unknown' : value]);
}

function sourceMode(model) {
  const specs = require('../data/product-details').getFilterSpecs(model.id);
  if (!specs) return null;
  const priming = snapshotPriming[specs.p];
  const firing = snapshotFiring[specs.f];
  let power = specs.power;
  if (!power && (priming === 'motor' || specs.i === 'Motorized 直压气筒')) power = 'electric';
  if (!priming && !firing && !power) return null;
  return { priming, firing, power };
}

function matchesQuery(model, variant, unit, mode, tokens) {
  if (!tokens.length) return true;
  const words = [model.id, model.name, model.englishName, model.series, model.summary, model.ammo, model.releaseYear,
    model.localizedName && model.localizedName.regionalProductCode].concat(model.aliases || []);
  if (model.series === 'N Series') words.push('N-Series');
  if (model.ammo && tokens.some(token => /[\u4e00-\u9fff]/.test(token))) {
    words.push(require('../data/product-details').ammoLabel(model.ammo));
  }
  if (variant) words.push(variant.name, variant.productCode, variant.year,
    facetText('region', variant.region), facetText('trigger', variant.trigger));
  if (unit) words.push(unit.name);
  if (mode) {
    words.push(mode.name);
    modeKeys.forEach(function (key) { words.push(facetText(key, mode[key])); });
    (mode.features || []).forEach(function (feature) { words.push(facetText('features', feature)); });
  }
  return matchesText(words, tokens);
}

/**
 * Pure model filtering. Region + trigger match one variant; release year is
 * model-level. All mechanics,
 * ammo and selected features match one mode of one firing unit.
 * With no variant facet, collection membership is model-level. With a variant
 * facet, owned / wanted must match that specific recorded variant. An unknown
 * variant lights up the model only. Missing always means model-level unowned.
 * An empty string means all; feature selections use AND, not OR.
 */
function filterModels(models, filters, collectionItems) {
  filters = filters || {};
  collectionItems = collectionItems || [];
  const tokens = searchTokens(filters.q);
  const features = Array.isArray(filters.features) ? filters.features.filter(Boolean)
    : filters.features ? [filters.features] : [];
  const hasModeFilters = features.length > 0 || modeKeys.some(function (key) {
    return filters[key] != null && filters[key] !== '';
  });
  const hasVariantFilters = !!(filters.region || filters.trigger);
  const owned = new Set();
  const wanted = new Set();
  collectionItems.forEach(function (item) {
    if (Number(item.quantity) > 0) owned.add(item.modelId);
    if (item.wanted === true) wanted.add(item.modelId);
  });

  return models.filter(function (model) {
    if (!matchesValue(model.series, filters.series)) return false;
    if (filters.releaseYear && Number(model.releaseYear) !== Number(filters.releaseYear)) return false;
    if (!matchesYear(model.releaseYear, filters.year)) return false;
    if (filters.collection === 'owned' && !owned.has(model.id)) return false;
    if (filters.collection === 'missing' && owned.has(model.id)) return false;
    if (filters.collection === 'wanted' && !wanted.has(model.id)) return false;

    const variants = (model.variants || []).filter(function (variant) {
      if (!matchesValue(variant.region, filters.region) || !matchesValue(variant.trigger, filters.trigger)) return false;
      if (hasVariantFilters && (filters.collection === 'owned' || filters.collection === 'wanted')) {
        return collectionItems.some(function (item) {
          if (item.modelId !== model.id || item.variantId !== variant.id) return false;
          return filters.collection === 'owned' ? Number(item.quantity) > 0 : item.wanted === true;
        });
      }
      return true;
    });
    if (hasVariantFilters && !variants.length) return false;

    let units = model.units || [];
    if (hasModeFilters && !units.length) {
      const mode = sourceMode(model);
      if (mode) units = [{ modes: [mode] }];
    }
    const candidates = [];
    units.forEach(function (unit) {
      (unit.modes || []).forEach(function (mode) {
        if (!modeKeys.every(function (key) { return matchesValue(mode[key], filters[key]); })) return;
        if (!features.every(function (feature) { return (mode.features || []).includes(feature); })) return;
        candidates.push({ unit, mode });
      });
    });
    if (hasModeFilters && !candidates.length) return false;

    // Missing evidence may be searched, but never fulfils a concrete facet.
    const variantCandidates = variants.length ? variants : [null];
    const modeCandidates = candidates.length ? candidates : [{ unit: null, mode: null }];
    return variantCandidates.some(function (variant) {
      return modeCandidates.some(function (candidate) {
        return matchesQuery(model, variant, candidate.unit, candidate.mode, tokens);
      });
    });
  });
}

module.exports = { filterModels, matchesText, searchTokens };
