'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

function catalogPage() {
  let definition;
  global.Page = value => { definition = value; };
  global.wx = { setNavigationBarTitle() {}, showShareMenu() {} };
  global.getApp = () => ({ store: { snapshot: () => ({ items: [], wanted: [], reviews: [], collectionSets: [] }) } });
  delete require.cache[require.resolve('../miniprogram/pages/catalog/catalog')];
  require('../miniprogram/pages/catalog/catalog');
  const page = Object.assign({}, definition, { data: JSON.parse(JSON.stringify(definition.data)) });
  page.patches = [];
  page.setData = changes => {
    page.patches.push(changes);
    for (const [key, value] of Object.entries(changes)) {
      const parts = key.replace(/\[(\d+)\]/g, '.$1').split('.');
      const target = parts.slice(0, -1).reduce((object, part) => object[part], page.data);
      target[parts.at(-1)] = value;
    }
  };
  page.onLoad({ brand: 'nerf' });
  page.onShow();
  return page;
}

function visibleCards(page) {
  return page.data.groups.flatMap((group, g) => group.subgroups.flatMap((subgroup, s) =>
    subgroup.items.map((item, i) => ({ item, path: `groups[${g}].subgroups[${s}].items[${i}]` }))
  ));
}

function coverError(item) {
  return { currentTarget: { dataset: { id: item.id, attempt: item.coverAttempt } } };
}

function coverPatchKeys(page) {
  return page.patches.splice(0).flatMap(Object.keys).filter(key => key !== 'hasImageErrors').sort();
}

test('catalogue and UI load only the compact cover index, not every product gallery', () => {
  const root = path.resolve(__dirname, '../miniprogram');
  for (const key of Object.keys(require.cache)) if (key.startsWith(root)) delete require.cache[key];
  global.Page = () => {};
  require('../miniprogram/pages/catalog/catalog');
  require('../miniprogram/pages/collection-set/collection-set');
  assert.equal(Object.keys(require.cache).filter(file => file.startsWith(root) && /image-galleries\.js$/.test(file)).length, 0, 'list routes must not parse the entire detail gallery');
});

test('catalogue retains product covers and sends each rendered card only once', () => {
  const page = catalogPage();
  const cards = page.data.groups.flatMap(group => group.subgroups.flatMap(subgroup => subgroup.items));
  assert.ok(cards.length > 10);
  assert.ok(cards.every(card => card.cover && card.cover.src), 'available remote covers must remain visible');
  assert.ok(page.data.list === undefined, 'raw models are never rendered and must stay out of setData');
  assert.ok(page.data.groups.every(group => !group.items), 'group.items duplicates subgroup cards');
});

test('failed catalogue cover falls back without re-requesting on a subsequent refresh', () => {
  const page = catalogPage();
  const first = page.data.groups[0].subgroups[0].items[0];
  const id = first.id;
  page.imageError(coverError(first));
  page.refresh();
  const card = page.data.groups.flatMap(group => group.subgroups.flatMap(subgroup => subgroup.items)).find(item => item.id === id);
  assert.ok(card.cover === null, 'failed covers should remain a brand placeholder while this page is open');
  page.retryImages();
  const retried = page.data.groups.flatMap(group => group.subgroups.flatMap(subgroup => subgroup.items)).find(item => item.id === id);
  assert.ok(retried.cover);
  assert.equal(page.data.hasImageErrors, false);
});

test('multiple cover errors and retry patch only the affected cards', () => {
  const page = catalogPage();
  const [first, second, untouched] = visibleCards(page).filter(entry => entry.item.cover);
  const original = [first.item.cover, second.item.cover, untouched.item.cover];
  const oldEvent = coverError(first.item);
  page.patches.length = 0;
  page.imageError(oldEvent);
  page.imageError(coverError(second.item));
  assert.deepEqual(coverPatchKeys(page), [first.path + '.cover', second.path + '.cover'].sort());
  assert.equal(first.item.cover, null);
  assert.equal(second.item.cover, null);
  assert.equal(untouched.item.cover, original[2]);
  assert.equal(page.data.hasImageErrors, true);
  page.imageError(oldEvent);
  assert.equal(page.patches.length, 0, 'a duplicate error does not write again');

  page.retryImages();
  assert.deepEqual(coverPatchKeys(page), [first, second].flatMap(({ path }) => [path + '.cover', path + '.coverAttempt']).sort());
  assert.deepEqual([first.item.cover, second.item.cover, untouched.item.cover], original);
  assert.equal(page.data.hasImageErrors, false);
  assert.equal(untouched.item.coverAttempt, 0);
  assert.ok(first.item.coverAttempt > 0);
  page.refresh();
  const refreshed = visibleCards(page).find(({ item }) => item.id === first.item.id);
  assert.equal(refreshed.item.coverAttempt, first.item.coverAttempt);
  page.patches.length = 0;
  page.imageError(oldEvent);
  assert.equal(page.patches.length, 0, 'an error from before retry cannot hide the restored cover');
  page.imageError(coverError(refreshed.item));
  assert.equal(refreshed.item.cover, null, 'the new attempt can still fail');
});

test('late cover errors after sorting target only the same visible model', () => {
  const page = catalogPage();
  const before = visibleCards(page).filter(entry => entry.item.cover);
  page.sort({ currentTarget: { dataset: { sort: 'newest' } } });
  let after = visibleCards(page);
  const movedCard = () => before.find(old => after.some(now => now.item.id === old.item.id && now.path !== old.path));
  const removed = before.find(old => !after.some(now => now.item.id === old.item.id));
  assert.ok(removed);
  page.patches.length = 0;
  page.imageError(coverError(removed.item));
  assert.equal(page.patches.length, 0, 'an error from a removed card cannot affect the new list');
  while (!movedCard() && page.data.hasMore) { page.more(); after = visibleCards(page); }
  const moved = movedCard();
  assert.ok(moved);
  const current = after.find(now => now.item.id === moved.item.id);
  page.patches.length = 0;
  page.imageError(coverError(moved.item));
  assert.deepEqual(coverPatchKeys(page), [current.path + '.cover']);
  assert.equal(current.item.cover, null);
  const template = fs.readFileSync(path.resolve(__dirname, '../miniprogram/pages/catalog/catalog.wxml'), 'utf8');
  const image = template.match(/<image\b[^>]*\bbinderror="imageError"[^>]*>/)[0];
  assert.match(image, /data-attempt="{{item\.coverAttempt}}"/, 'the request attempt must travel with the rendered image');
});


test('CDN thumbnails preserve aspect ratio, query strings and never upscale smaller renditions', () => {
  const { compactImageSource: compact } = require('../miniprogram/utils/image-source');
  assert.equal(compact('https://static.wikia.nocookie.net/nerf/images/a/a/Test.png/revision/latest/scale-to-width-down/240?cb=123',640), 'https://static.wikia.nocookie.net/nerf/images/a/a/Test.png/revision/latest/scale-to-width-down/240?cb=123');
  assert.equal(compact('https://cdn.sanity.io/images/project/data/photo-1600x1200.png?w=1600&amp;h=1200&amp;auto=format',320), 'https://cdn.sanity.io/images/project/data/photo-1600x1200.png?auto=format&w=320&fit=max');
  assert.equal(compact('https://cdn.shopify.com/s/files/1/photo.jpg?v=123&width=1000',320), 'https://cdn.shopify.com/s/files/1/photo.jpg?v=123&width=320');
  assert.equal(compact('/assets/open/photo.jpg',320),'/assets/open/photo.jpg');
  assert.equal(compact('https://example.org/photo.jpg',320),'https://example.org/photo.jpg');
});

test('cover index preserves licensed local photos and omits known brand-only logos', () => {
  const covers = require('../miniprogram/data/image-covers');
  const originals = require('../miniprogram/data/open-images');
  assert.equal(Object.keys(covers).length, 885);
  const galleries = require('../miniprogram/data/image-galleries');
  const urls = Object.values(covers).map(cover => cover.src).concat(Object.values(galleries).flat());
  assert.ok(urls.every(url => !/zurutoys\.com|cdn\.sanity\.io/.test(url)), 'dead hosts must not come back');
  for (const [id, image] of Object.entries(originals)) assert.equal(covers[id].src, image.src);
  assert.equal(covers['xshot-xshot-caliber'], undefined);
  assert.equal(covers['xshot-xshot-ranger-x8'], undefined);
});

function collectionSetPage(modelIds) {
  let definition;
  global.Page = value => { definition = value; };
  const snapshot = { items: [], wanted: [], reviews: [], collectionSets: [{ id: 'targets', name: 'Rival', modelIds }] };
  global.getApp = () => ({ store: { snapshot: () => snapshot } });
  global.wx = { setNavigationBarTitle() {} };
  delete require.cache[require.resolve('../miniprogram/pages/collection-set/collection-set')];
  require('../miniprogram/pages/collection-set/collection-set');
  const page = Object.assign({}, definition, { data: JSON.parse(JSON.stringify(definition.data)) });
  page.patches = [];
  page.setData = changes => {
    page.patches.push(changes);
    for (const [key, value] of Object.entries(changes)) {
      const match = key.match(/^selected\[(\d+)\]\.(cover|coverAttempt)$/);
      if (match) page.data.selected[Number(match[1])][match[2]] = value;
      else page.data[key] = value;
    }
  };
  page.onLoad({ id: 'targets' });
  return page;
}

test('collection-set image failure switches only that row to a persistent placeholder', () => {
  const page = collectionSetPage(['saturn', 'prometheus']);
  assert.ok(page.data.selected.every(item => item.cover));
  page.imageError({ currentTarget: { dataset: { id: 'saturn' } } });
  assert.equal(page.data.selected[0].cover, null);
  assert.ok(page.data.selected[1].cover);
  page.refreshSelected();
  assert.equal(page.data.selected[0].cover, null);
  assert.ok(page.data.selected[1].cover);
});


test('detail gallery failures retain original sources and retry restores them', () => {
  let definition;
  global.Page = value => { definition = value; };
  delete require.cache[require.resolve('../miniprogram/pages/detail/detail')];
  require('../miniprogram/pages/detail/detail');
  const original = [{src:'https://example.org/a.png'}, {src:'https://example.org/b.png'}];
  const page = Object.assign({}, definition, {originalGallery:original.slice(),data:{gallery:original.slice(),activeImage:original[0],activeImageIndex:0}});
  page.setData = values => Object.assign(page.data,values);
  page.galleryError({currentTarget:{dataset:{src:original[0].src,index:0}}});
  assert.equal(page.data.activeImage.src,original[1].src);
  page.galleryError({currentTarget:{dataset:{src:original[0].src,index:0}}});
  assert.equal(page.data.gallery.length,1,'a late event cannot remove the replacement image');
  page.galleryError({currentTarget:{dataset:{src:original[1].src,index:0}}});
  assert.equal(page.data.galleryFailed,true);
  assert.equal(page.data.activeImage,null);
  page.retryGallery();
  assert.equal(page.data.gallery.length,2);
  assert.equal(page.data.galleryFailed,false);
  assert.equal(page.data.activeImage.src,original[0].src);
  page.imageLoaded({currentTarget:{dataset:{src:original[0].src}}});
  assert.equal(page.data.imageLoading,false);
});

const BLOCKED = { width: 300, height: 171 };

test('收藏集混合灰图和网络错误时，只重试普通失败的封面，忽略迟到事件', () => {
  const page = collectionSetPage(['saturn', 'dart-zone-ptt-renegade', 'prometheus']);
  const [blocked, broken, loaded] = page.data.selected;
  const original = broken.cover;
  const stale = coverError(broken);
  page.imageLoaded({ ...coverError(blocked), detail: BLOCKED });
  page.imageError(stale);
  page.onShow();
  assert.equal(page.data.hasImageErrors, true);
  page.patches.length = 0;
  page.retryImages();
  assert.equal(page.data.selected[0].cover, null);
  assert.deepEqual(page.data.selected[1].cover, original);
  assert.deepEqual(page.data.selected[2].cover, loaded.cover);
  assert.equal(page.data.hasImageErrors, false);
  assert.deepEqual(coverPatchKeys(page), ['selected[1].cover', 'selected[1].coverAttempt']);
  page.imageError(stale);
  assert.equal(page.patches.length, 0);
  const current = coverError(page.data.selected[1]);
  page.imageError(current);
  assert.equal(page.data.hasImageErrors, true);
  page.removeModel(current);
  page.imageError(current);
  assert.equal(page.data.hasImageErrors, false);
  assert.equal(page.data.selected[0].cover, null);
  assert.ok(page.data.selected[1].cover);
  const template = fs.readFileSync(path.resolve(__dirname, '../miniprogram/pages/collection-set/collection-set.wxml'), 'utf8');
  assert.match(template.match(/<image\b[^>]*\bbinderror="imageError"[^>]*>/)[0], /data-attempt="{{item\.coverAttempt}}"/);
});

const fandom = name => 'https://static.wikia.nocookie.net/nerf/images/a/a/' + name + '/revision/latest/scale-to-width-down/480';

test('only the grey Fandom picture counts as blocked', () => {
  const { isBlockedImage } = require('../miniprogram/utils/image-source');
  assert.equal(isBlockedImage(fandom('A.png'), BLOCKED), true);
  assert.equal(isBlockedImage(fandom('A.png'), { width: 320, height: 182 }), false);
  assert.equal(isBlockedImage('https://cdn.shopify.com/a.png', BLOCKED), false);
  assert.equal(isBlockedImage(fandom('A.png'), undefined), false);
});

test('blocked catalogue covers become text covers without offering a retry', () => {
  const page = catalogPage();
  const [blocked, broken, loaded] = visibleCards(page).filter(entry => entry.item.cover && /wikia/.test(entry.item.cover.src));
  const event = (item, detail) => Object.assign(coverError(item), { detail });
  page.imageLoaded(event(loaded.item, { width: 320, height: 200 }));
  assert.ok(loaded.item.cover);
  page.imageLoaded(event(blocked.item, BLOCKED));
  assert.equal(blocked.item.cover, null);
  assert.equal(page.data.hasImageErrors, false);
  page.imageError(coverError(broken.item));
  page.retryImages();
  assert.ok(broken.item.cover);
  assert.equal(blocked.item.cover, null, 'retrying a blocked host cannot help');
  page.refresh();
  assert.equal(visibleCards(page).find(entry => entry.item.id === blocked.item.id).item.cover, null);
  const template = fs.readFileSync(path.resolve(__dirname, '../miniprogram/pages/catalog/catalog.wxml'), 'utf8');
  assert.match(template.match(/<image\b[^>]*\bbinderror="imageError"[^>]*>/)[0], /bindload="imageLoaded"/);
});

test('blocked collection-set covers become placeholders without offering a retry', () => {
  let definition;
  global.Page = value => { definition = value; };
  delete require.cache[require.resolve('../miniprogram/pages/collection-set/collection-set')];
  require('../miniprogram/pages/collection-set/collection-set');
  const page = Object.assign({}, definition, { data: { selected: [{ id: 'saturn', cover: {} }], hasImageErrors: false } });
  const patches = [];
  page.setData = changes => patches.push(changes);
  page.imageLoaded({ currentTarget: { dataset: { id: 'saturn' } }, detail: { width: 320, height: 200 } });
  assert.deepEqual(patches, []);
  page.imageLoaded({ currentTarget: { dataset: { id: 'saturn' } }, detail: BLOCKED });
  assert.deepEqual(patches, [{ 'selected[0].cover': null }]);
  const template = fs.readFileSync(path.resolve(__dirname, '../miniprogram/pages/collection-set/collection-set.wxml'), 'utf8');
  assert.match(template, /bindload="imageLoaded" binderror="imageError"/);
});

test('a blocked detail image drops the whole host and keeps the other pictures', () => {
  let definition;
  global.Page = value => { definition = value; };
  delete require.cache[require.resolve('../miniprogram/pages/detail/detail')];
  require('../miniprogram/pages/detail/detail');
  const open = gallery => {
    const page = Object.assign({}, definition, { originalGallery: gallery.slice(), data: { gallery, activeImage: gallery[0], activeImageIndex: 0, imageLoading: true, galleryFailed: false } });
    page.setData = values => Object.assign(page.data, values);
    return page;
  };
  const loaded = src => ({ currentTarget: { dataset: { src } }, detail: BLOCKED });
  const mixed = open([{ src: fandom('A.png') }, { src: fandom('B.png') }, { src: 'https://cdn.shopify.com/c.png' }]);
  mixed.coverPreviewLoaded(loaded(fandom('A.png')));
  assert.deepEqual(mixed.data.gallery.map(image => image.src), ['https://cdn.shopify.com/c.png']);
  assert.equal(mixed.data.activeImage.src, 'https://cdn.shopify.com/c.png');
  assert.equal(mixed.data.imageLoading, true);
  mixed.data.imageLoading = false;
  mixed.imageLoaded(loaded(fandom('A.png')));
  assert.equal(mixed.data.imageLoading, false, 'a late event for a dropped image changes nothing');
  const local = open([{ src: '/assets/open/a.jpg' }, { src: fandom('B.png') }, { src: fandom('C.png') }]);
  Object.assign(local.data, { activeImage: { ...local.data.activeImage }, imageLoading: false }); // setData stores copies
  local.dropBlockedImages(loaded(fandom('B.png')));
  assert.deepEqual(local.data.gallery.map(image => image.src), ['/assets/open/a.jpg'], 'a blocked thumbnail removes the grey pictures');
  assert.equal(local.data.activeImage.src, '/assets/open/a.jpg');
  assert.equal(local.data.imageLoading, false, 'the picture already on screen stays loaded');
  const template = fs.readFileSync(path.resolve(__dirname, '../miniprogram/pages/detail/detail.wxml'), 'utf8');
  assert.match(template.match(/<image class="gallery-thumb-image"[^>]*>/)[0], /data-src="\{\{item\.src\}\}" bindload="dropBlockedImages"/);
  const only = open([{ src: fandom('A.png') }, { src: fandom('B.png') }]);
  only.imageLoaded(loaded(fandom('A.png')));
  assert.equal(only.data.activeImage, null);
  assert.equal(only.data.galleryFailed, false, 'no retry button for a blocked host');
  assert.equal(only.data.imageLoading, false);
});
