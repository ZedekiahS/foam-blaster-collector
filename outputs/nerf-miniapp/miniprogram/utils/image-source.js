'use strict';

// Keep CDN transformations at one boundary. Do not upscale an already smaller rendition.
// Sanity uses w/h; Shopify uses width/height. Unknown hosts keep their original URL.
function compactImageSource(src, width) {
  const value = String(src || '').replace(/&amp;/g, '&');
  if (!/^https?:\/\//i.test(value)) return value;
  const target = Math.max(1, Math.round(Number(width) || 320));
  if (/^https?:\/\/static\.wikia\.nocookie\.net\//i.test(value)) {
    const match = value.match(/^(.*?\/revision\/latest)(?:\/scale-to-width-down\/(\d+))?(\?.*)?$/i);
    if (match) return match[1] + '/scale-to-width-down/' + Math.min(target, Number(match[2]) || target) + (match[3] || '');
  }
  const sanity = /^https?:\/\/cdn\.sanity\.io\//i.test(value);
  const shopify = /^https?:\/\/cdn\.shopify\.com\//i.test(value);
  if (!sanity && !shopify) return value;
  const parts = value.split('?');
  const params = (parts[1] || '').split('&').filter(Boolean);
  const existing = params.find(param => /^(?:width|w)=\d+$/.test(param));
  const size = Math.min(target, existing ? Number(existing.split('=')[1]) : target);
  const kept = params.filter(param => !/^(?:width|w|height|h|fit)=/.test(param));
  kept.push((sanity ? 'w=' : 'width=') + size);
  if (sanity) kept.push('fit=max');
  return parts[0] + '?' + kept.join('&');
}

function isFandomImage(src) {
  return /^https?:\/\/static\.wikia\.nocookie\.net\//i.test(String(src || ''));
}

// Fandom answers mini program requests with 404 plus this one grey 300x171 picture. The image
// component renders it and fires load, not error, so its size is the only signal available.
function isBlockedImage(src, detail) {
  return isFandomImage(src) && !!detail && Number(detail.width) === 300 && Number(detail.height) === 171;
}

module.exports = { compactImageSource, isFandomImage, isBlockedImage };
