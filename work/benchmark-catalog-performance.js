'use strict';

const fs = require('fs');
const path = require('path');
const { performance } = require('perf_hooks');

const editionRoot = require('./lib/app-target')(process.argv.slice(2));
const appRoot = path.join(editionRoot, 'miniprogram');
const unifiedPath = path.join(appRoot, 'data/unified-catalog.js');
const source = fs.readFileSync(unifiedPath, 'utf8');
const unified = require(unifiedPath);
const catalog = require(path.join(appRoot, 'core/multibrand-catalog.js'));
const emptySnapshot = { items: [], wanted: [], reviews: [] };

function median(values) {
  const sorted = values.slice().sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)];
}

function measure(fn, rounds) {
  const values = [];
  for (let index = 0; index < rounds; index += 1) {
    const start = performance.now();
    fn();
    values.push(performance.now() - start);
  }
  return { medianMs: median(values), maxMs: Math.max(...values) };
}

function evaluateFresh() {
  const module = { exports: {} };
  Function('module', 'exports', source)(module, module.exports);
  return module.exports;
}

const target = unified.models[Math.floor(unified.models.length * 0.63)];

const results = {
  measuredAt: new Date().toISOString(),
  edition: path.basename(editionRoot),
  fileBytes: fs.statSync(unifiedPath).size,
  models: unified.meta.models,
  variants: unified.meta.variants,
  defaultModels: unified.models.filter(model => model.projectileKind !== 'gel').length,
  defaultVariants: unified.models.filter(model => model.projectileKind !== 'gel').reduce((sum, model) => sum + model.variants.length, 0),
  moduleEvaluation: measure(evaluateFresh, 15),
  brandOperations: {}
};

['nerf', 'dart-zone', 'xshot'].forEach(brandId => {
  let visible = [];
  const filterAll = measure(() => {
    visible = catalog.filterBrandModels(unified.models, brandId, {}, '', emptySnapshot);
  }, 50);
  const search = measure(() => catalog.filterBrandModels(unified.models, brandId, {}, brandId === 'nerf' ? 'stryfe' : 'pro', emptySnapshot), 50);
  const grouping = measure(() => catalog.groupBySeries(visible), 50);
  const sampleCards = visible.slice(0, 80).map(model => ({
    id: model.id, name: model.name, series: model.series, year: model.releaseYear,
    projectileKind: model.projectileKind, variantCount: model.variants.length
  }));
  results.brandOperations[brandId] = {
    visibleModels: visible.length,
    filterAll,
    search,
    grouping,
    sampleCards: sampleCards.length,
    sampleCardBytes: Buffer.byteLength(JSON.stringify(sampleCards))
  };
});

results.detailLookup = measure(() => unified.getModel(target.id), 5000);
results.detailPayloadBytes = Buffer.byteLength(JSON.stringify(target));
results.note = 'Node desktop benchmark: algorithm and data headroom only; it does not measure WeChat rendering or remote image latency.';

console.log(JSON.stringify(results, null, 2));
