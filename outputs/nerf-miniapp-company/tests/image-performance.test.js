'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');

function catalogPage() {
  let definition;
  global.Page = value => { definition = value; };
  global.wx = { setNavigationBarTitle() {}, showShareMenu() {} };
  global.getApp = () => ({ store: { snapshot: () => ({ items: [], wanted: [], reviews: [], collectionSets: [] }) } });
  delete require.cache[require.resolve('../miniprogram/pages/catalog/catalog')];
  require('../miniprogram/pages/catalog/catalog');
  const page = Object.assign({}, definition, { data: JSON.parse(JSON.stringify(definition.data)) });
  page.setData = changes => { page.data = Object.assign(page.data, changes); };
  page.onLoad({ brand: 'nerf' });
  page.onShow();
  return page;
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
  const id = page.data.groups[0].subgroups[0].items[0].id;
  page.imageError({ currentTarget: { dataset: { id } } });
  page.refresh();
  const card = page.data.groups.flatMap(group => group.subgroups.flatMap(subgroup => subgroup.items)).find(item => item.id === id);
  assert.ok(card.cover === null, 'failed covers should remain a brand placeholder while this page is open');
  page.retryImages();
  const retried = page.data.groups.flatMap(group => group.subgroups.flatMap(subgroup => subgroup.items)).find(item => item.id === id);
  assert.ok(retried.cover);
  assert.equal(page.data.hasImageErrors, false);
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
  assert.equal(Object.keys(covers).length, 895);
  for (const [id, image] of Object.entries(originals)) assert.equal(covers[id].src, image.src);
  assert.equal(covers['xshot-xshot-caliber'], undefined);
  assert.equal(covers['xshot-xshot-ranger-x8'], undefined);
});

test('collection-set image failure switches only that row to a persistent placeholder', () => {
  let definition;
  global.Page = value => { definition = value; };
  const snapshot = { items: [], wanted: [], reviews: [], collectionSets: [{ id: 'targets', name: 'Rival', modelIds: ['saturn', 'prometheus'] }] };
  global.getApp = () => ({ store: { snapshot: () => snapshot } });
  global.wx = { setNavigationBarTitle() {} };
  delete require.cache[require.resolve('../miniprogram/pages/collection-set/collection-set')];
  require('../miniprogram/pages/collection-set/collection-set');
  const page = Object.assign({}, definition, { data: JSON.parse(JSON.stringify(definition.data)) });
  page.setData = changes => {
    for (const [key, value] of Object.entries(changes)) {
      const match = key.match(/^selected\[(\d+)\]\.cover$/);
      if (match) page.data.selected[Number(match[1])].cover = value;
      else page.data[key] = value;
    }
  };
  page.onLoad({ id: 'targets' });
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
