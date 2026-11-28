'use strict';

const fs = require('fs');
const path = require('path');

const editionRoot = require('./lib/app-target')(process.argv.slice(2));
const manifestPath = path.join(editionRoot, 'open-image-sources.json');
const assetRoot = path.join(editionRoot, 'miniprogram/assets/open');
const outputPath = path.join(editionRoot, 'miniprogram/data/open-images.js');
const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));

const images = {};
manifest.forEach(item => {
  const localPath = path.join(assetRoot, item.fileName);
  if (!fs.existsSync(localPath)) throw new Error('Missing licensed image asset: ' + localPath);
  if (images[item.modelId]) throw new Error('Duplicate licensed image model: ' + item.modelId);
  images[item.modelId] = {
    src: '/assets/open/' + item.fileName,
    title: item.title,
    sourcePage: item.sourcePage,
    creator: item.creator,
    license: item.license,
    licenseUrl: item.licenseUrl,
    credit: item.credit,
    caption: item.caption,
    scope: 'model-reference',
    publicationRights: item.rightsStatus,
    verifiedAt: item.verifiedAt,
    modified: !!item.modified,
    modificationNote: item.modificationNote || ''
  };
});

const payload = '// Generated from open-image-sources.json. Every entry has a reusable license or public-domain status.\nmodule.exports=' + JSON.stringify(images, null, 2) + ';\n';
fs.writeFileSync(outputPath, payload);
console.log(JSON.stringify({ outputPath, images: Object.keys(images).length, bytes: Buffer.byteLength(payload) }, null, 2));
