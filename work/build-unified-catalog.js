'use strict';

const fs = require('fs');
const path = require('path');

const editionRoot = require('./lib/app-target')(process.argv.slice(2));
const appRoot = path.join(editionRoot, 'miniprogram');
const { models: richNerfModels } = require(path.join(appRoot, 'data/catalog.js'));
const { entries: nerfEntries } = require(path.join(appRoot, 'data/directory.js'));
const { meta: nerfMeta, models: normalizedNerfModels } = require(path.join(appRoot, 'data/normalized-directory.js'));
const localizedNames = require(path.join(appRoot, 'data/localized-names.js'));

const nerfEntriesById = Object.fromEntries(nerfEntries.map(entry => [String(entry.id), entry]));
const richNerfById = Object.fromEntries(richNerfModels.map(model => [model.id, model]));

function clean(value) {
  return String(value == null ? '' : value).replace(/&#91;\s*\d+\s*&#93;/g, '').replace(/\[\s*\d+\s*\]/g, '').trim();
}

function slug(value) {
  return String(value || 'unknown').normalize('NFKD').toLowerCase()
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 80) || 'unknown';
}

function exactYear(value) {
  const match = String(value || '').match(/(?:19|20)\d{2}/);
  return match ? Number(match[0]) : null;
}

function unique(values) {
  return Array.from(new Set(values.filter(Boolean)));
}

function regionCode(label) {
  const value = clean(label).toLowerCase();
  if (/中国大陆|mainland china|\bchina\b/.test(value)) return 'CN';
  if (/美国|united states|\busa?\b/.test(value)) return 'US';
  if (/澳大利亚|australia/.test(value)) return 'AU';
  if (/英国|加拿大|日本|新加坡|欧洲|墨西哥|奥地利|菲律宾|新西兰|巴西|泰国|中国香港|india|austria|canada|europe|germany|france|\buk\b/i.test(value)) return 'other';
  return 'unknown';
}

function releaseRegions(labels) {
  const codes = unique(labels.flatMap(label => clean(label).split(/\s*\/\s*|,|\s+and\s+/i)).map(regionCode)).filter(code => code !== 'unknown');
  return codes.length > 1 ? codes : codes[0] || 'unknown';
}

function projectileKind(ammo) {
  const value = String(ammo || '').toLowerCase();
  if (/gel/.test(value)) return 'gel';
  if (/rival|round|ball|球/.test(value)) return 'round';
  if (/disc|碟/.test(value)) return 'disc';
  if (/arrow|泡棉箭/.test(value)) return 'arrow';
  if (/missile|rocket|导弹|火箭/.test(value)) return 'missile';
  return 'dart';
}

function normalizeProjectileKind(value, ammo) {
  const kind = clean(value).toLowerCase();
  if (kind === 'gel' || /gel/.test(kind)) return 'gel';
  if (/round|ball/.test(kind)) return 'round';
  if (/arrow/.test(kind)) return 'arrow';
  if (/disc/.test(kind)) return 'disc';
  if (/missile|rocket/.test(kind)) return 'missile';
  if (/dart/.test(kind)) return 'dart';
  return projectileKind(ammo);
}

function sourceObjects(entry) {
  return entry && entry.source ? [{ title: entry.name + ' 原始资料', url: entry.source }] : [];
}

function genericNerfVariant(entity, release, index) {
  const entry = nerfEntriesById[String(release.entryId)] || {};
  const regions = release.regionalReleases || [];
  const known = regions.filter(region => !region.pending);
  const codes = unique(regions.flatMap(region => region.productCodes || []));
  const regionLabels = unique(known.map(region => clean(region.region)));
  return {
    id: 'nerf-version-' + release.entryId,
    modelId: '',
    name: release.versionLabel && release.versionLabel !== '来源版本' ? release.versionLabel : entry.name || ('版本 ' + (index + 1)),
    type: release.versionType || 'standard',
    region: releaseRegions(regionLabels),
    regionLabel: regionLabels.join(' / ') || '地区待核',
    trigger: null,
    year: exactYear(entry.year),
    productCode: codes.join(' / '),
    status: 'source-backed-draft',
    ratingEligible: false,
    images: [],
    sourceEntryId: String(release.entryId),
    sources: sourceObjects(entry),
    regionalReleases: regions
  };
}

function versionCodes(version) {
  return unique(String(version.productCode || '').split(/[\s/,]+/).map(value => value.trim()));
}

// Normalize only known spelling and parent-label duplicates. Preserve
// distinct series, trigger notes and unrelated families.
const nerfSeriesLabels = new Map([
  ['N-Series', 'N Series'],
  ['N-Strike N-Strike Mega / N-Strike Mega', 'N-Strike Mega'],
  ['N-Strike Elite N-Strike Elite Mega', 'N-Strike Elite Mega'],
  ['N-Strike Elite N-Strike Elite Mega / N-Strike Elite N-Strike Mega', 'N-Strike Elite Mega / N-Strike Mega'],
  ['N-Strike Elite N-Strike Elite Mega / N-Strike N-Strike Mega (gray trigger) / N-Strike Mega', 'N-Strike Elite Mega / N-Strike Mega (gray trigger)']
]);

function buildNerfModel(entity) {
  const primary = nerfEntriesById[String(entity.primaryEntryId)] || {};
  const series = clean(primary.series);
  const rich = entity.verifiedModelId ? richNerfById[entity.verifiedModelId] : null;
  const genericVariants = entity.releases.map((release, index) => genericNerfVariant(entity, release, index));
  let variants = genericVariants;
  if (rich) {
    const claimedEntries = new Set();
    const richVariants = (rich.variants || []).map(variant => {
      const codes = versionCodes(variant);
      const match = genericVariants.find(candidate => !claimedEntries.has(candidate.sourceEntryId) && codes.length && codes.some(code => versionCodes(candidate).includes(code)));
      if (match) claimedEntries.add(match.sourceEntryId);
      return Object.assign({}, variant, {
        modelId: rich.id,
        type: variant.type || (match && match.type) || 'documented_variant',
        region: variant.region || (match && match.region) || 'unknown',
        regionLabel: variant.region ? ({ CN: '中国大陆', US: '美国', AU: '澳大利亚' }[variant.region] || variant.region) : (match && match.regionLabel) || '地区待核',
        sourceEntryId: match ? match.sourceEntryId : '',
        regionalReleases: match ? match.regionalReleases : [],
        sources: match ? match.sources : []
      });
    });
    variants = richVariants.concat(genericVariants.filter(candidate => !claimedEntries.has(candidate.sourceEntryId)));
  }
  const ammo = rich ? rich.ammo : primary.ammo;
  const projectileKinds = unique(clean(ammo).split('/').map(projectileKind));
  const id = rich ? rich.id : 'nerf-' + entity.id;
  variants = variants.map(variant => Object.assign({}, variant, { modelId: id }));
  const sources = unique(entity.releases.map(release => (nerfEntriesById[String(release.entryId)] || {}).source))
    .map((url, index) => ({ title: (index ? '补充版本来源 ' : '型号来源 ') + (index + 1), url }));
  return Object.assign({}, rich || {}, {
    id,
    brandId: 'nerf',
    brandName: 'NERF',
    directoryModelId: entity.id,
    name: rich ? rich.name : entity.name,
    englishName: rich ? rich.englishName : entity.name,
    aliases: unique(primary.aliases || []),
    series: rich ? rich.series : nerfSeriesLabels.get(series) || series || '系列待整理',
    summary: rich ? rich.summary : '',
    ammo: rich ? rich.ammo : clean(primary.ammo) || '弹种待核',
    projectileKind: projectileKind(ammo),
    ...(projectileKinds.length > 1 ? { projectileKinds } : {}),
    releaseYear: rich && rich.releaseYear ? rich.releaseYear : entity.firstYear || exactYear(primary.year),
    lastReleaseYear: entity.lastYear || entity.firstYear || null,
    variants,
    units: rich ? rich.units || [] : [],
    sources: rich && rich.sources && rich.sources.length ? rich.sources : sources,
    confidence: entity.mergeConfidence,
    catalogStatus: rich ? 'verified_detail' : 'source_backed_draft'
  });
}

function externalVariant(brandId, modelId, version, index, model) {
  const rawRegion = Array.isArray(version.region) ? version.region.join(' / ') : version.region || '';
  const broadRegion = /^global$/i.test(clean(rawRegion));
  const rawSources = unique([].concat(version.sourceUrls || [], version.sourceUrl || []).filter(Boolean));
  const hasVersionYear = version.year != null || version.releaseYear != null;
  return {
    id: brandId + '-version-' + slug(version.id || version.name || (model.name + '-' + index)),
    modelId,
    name: clean(version.name) || (index ? '版本 ' + (index + 1) : '标准／首发版本'),
    type: version.type || 'standard',
    releaseBrand: clean(version.brand || model.brand),
    region: broadRegion ? null : releaseRegions([rawRegion]),
    regionLabel: broadRegion ? '多地区资料，具体市场待核' : clean(rawRegion) || '发行市场待核',
    regionNote: clean(version.regionNote),
    retailer: clean(version.retailer),
    trigger: null,
    year: version.yearUnknown ? null : hasVersionYear ? Number(version.year || version.releaseYear) || null : Number(model.firstYear) || null,
    productCode: clean(version.productCode),
    status: version.status || 'source-backed-draft',
    ratingEligible: false,
    images: [],
    sources: rawSources.map((url, sourceIndex) => ({ title: '版本来源 ' + (sourceIndex + 1), url }))
  };
}

function buildExternalModel(brandId, brandName, model, index) {
  const id = brandId + '-' + slug(model.id || model.name || index);
  const rawSeries = clean(model.series);
  const series = !rawSeries || /^unclassified$/i.test(rawSeries) ? '早期／系列待核' : rawSeries;
  let versions = Array.isArray(model.versions) ? model.versions : [];
  if (!versions.length) versions = [{ id: 'standard', name: '标准／首发版本', type: 'standard', sourceUrls: model.sourceUrls || [] }];
  const variants = versions.map((version, versionIndex) => externalVariant(brandId, id, version, versionIndex, model));
  const sourceUrls = unique([].concat(model.sourceUrls || [], model.sourceUrl || []).filter(Boolean));
  return {
    id,
    brandId,
    brandName,
    releaseBrand: clean(model.brand) || brandName,
    name: clean(model.name) || id,
    englishName: clean(model.englishName || model.name),
    aliases: unique(model.aliases || []),
    series,
    parentSeries: clean(model.parentSeries || model.family),
    subseries: clean(model.subseries),
    summary: clean(model.summary),
    ammo: clean(model.ammo) || (brandId === 'xshot' ? 'XSHOT foam darts' : 'foam darts'),
    projectileKind: normalizeProjectileKind(model.projectileKind, model.ammo),
    releaseYear: Number(model.firstYear) || null,
    lastReleaseYear: Number(model.lastYear) || Number(model.firstYear) || null,
    variants,
    units: Array.isArray(model.units) ? model.units : [],
    images: Array.isArray(model.images) ? model.images : [],
    sources: sourceUrls.map((url, sourceIndex) => ({ title: '型号来源 ' + (sourceIndex + 1), url })),
    confidence: model.confidence || 'medium',
    catalogStatus: model.status || 'source_backed_draft'
  };
}

const nerfModels = normalizedNerfModels.map(buildNerfModel);
const dartZone = require(path.join(editionRoot, 'research/dartzone-catalog-normalized.json'));
const xshot = require(path.join(editionRoot, 'research/xshot-catalog-normalized.json'));
const dartZoneModels = dartZone.models.map((model, index) => buildExternalModel('dart-zone', 'Dart Zone', model, index));
const xshotModels = xshot.models.map((model, index) => buildExternalModel('xshot', 'ZURU XSHOT', model, index));
function applyLocalizedName(model) {
  const localized = localizedNames[model.id];
  if (!localized) return model;
  const fullName = clean(localized.zhCN);
  return Object.assign({}, model, {
    name: fullName.replace(/发射器$/, ''),
    englishName: model.englishName || model.name,
    aliases: unique([].concat(model.aliases || [], fullName)),
    localizedName: localized
  });
}
function compactModel(model) {
  const result = Object.assign({}, model, {
    variants: model.variants.map(variant => {
      const item = Object.assign({}, variant);
      item.sources = (item.sources || []).map(source => ({ url: source.url }));
      delete item.modelId;
      delete item.ratingEligible;
      delete item.images;
      delete item.sourceEntryId;
      delete item.regionalReleases;
      delete item.status;
      return item;
    })
  });
  delete result.directoryModelId;
  delete result.catalogStatus;
  result.sources = (result.sources || []).map(source => ({ url: source.url }));
  if (!result.summary) delete result.summary;
  if (!result.parentSeries) delete result.parentSeries;
  if (!result.subseries) delete result.subseries;
  if (Array.isArray(result.aliases) && !result.aliases.length) delete result.aliases;
  if (Array.isArray(result.units) && !result.units.length) delete result.units;
  if (Array.isArray(result.images) && !result.images.length) delete result.images;
  return result;
}
const models = nerfModels.concat(dartZoneModels, xshotModels).map(applyLocalizedName).map(compactModel);

const ids = new Set();
const variantIds = new Set();
models.forEach(model => {
  if (ids.has(model.id)) throw new Error('Duplicate model id: ' + model.id);
  ids.add(model.id);
  if (!model.variants.length) throw new Error('Model has no variants: ' + model.id);
  model.variants.forEach(variant => {
    if (variantIds.has(variant.id)) throw new Error('Duplicate variant id: ' + variant.id);
    variantIds.add(variant.id);
  });
});

const byBrand = {};
const modelIdsByBrand = {};
const variantIdsByBrand = {};
['nerf', 'dart-zone', 'xshot'].forEach(brandId => {
  const brandModels = models.filter(model => model.brandId === brandId);
  const mainModels = brandModels.filter(model => model.projectileKind !== 'gel');
  byBrand[brandId] = {
    models: brandModels.length,
    variants: brandModels.reduce((total, model) => total + model.variants.length, 0),
    mainModels: mainModels.length,
    mainVariants: mainModels.reduce((total, model) => total + model.variants.length, 0),
    sourceRecords: brandId === 'nerf' ? nerfMeta.sourceEntries : brandModels.reduce((total, model) => total + model.variants.length, 0)
  };
  modelIdsByBrand[brandId] = brandModels.map(model => model.id);
  variantIdsByBrand[brandId] = brandModels.flatMap(model => model.variants.map(variant => variant.id));
});

const meta = {
  updatedAt: [nerfMeta.updatedAt, dartZone.generatedAt, xshot.generatedAt].map(date => date.slice(0, 10)).sort().pop(),
  models: models.length,
  variants: models.reduce((total, model) => total + model.variants.length, 0),
  byBrand,
  modelIdsByBrand,
  variantIdsByBrand,
  scope: 'source_backed_multi_brand_first_pass'
};

const target = path.join(appRoot, 'data/unified-catalog.js');
const payload = '// Generated by work/build-unified-catalog.js from miniprogram/data and research.\n' +
  'const data=' + JSON.stringify({ meta, models }) + ';\n' +
  'const byId=Object.fromEntries(data.models.map(model=>[model.id,model]));\n' +
  'function getModel(id){return byId[id]||null;}\n' +
  'function getBrandModels(brandId){return data.models.filter(model=>model.brandId===brandId);}\n' +
  'module.exports={meta:data.meta,models:data.models,getModel,getBrandModels};\n';
fs.writeFileSync(target, payload);
console.log(JSON.stringify({ target, bytes: Buffer.byteLength(payload), models: meta.models, variants: meta.variants, byBrand }, null, 2));
