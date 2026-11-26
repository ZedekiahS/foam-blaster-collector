'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const share = require('../miniprogram/utils/share');
const { models } = require('../miniprogram/data/unified-catalog');

test('public share cards use a packaged image, never a screenshot of private records', () => {
  const model = models.find(item => item.id === 'shockwave');
  for (const card of [share.home(), share.catalog({id:'nerf',label:'NERF'}), share.catalogTimeline({id:'nerf'}), share.detail(model), share.detailTimeline(model)]) {
    assert.match(card.imageUrl || '', /^\/assets\//);
    assert.ok(fs.existsSync(path.join(__dirname, '../miniprogram', card.imageUrl)));
  }
});

test('shared model links open public facts even if the recipient already owns the model', () => {
  const model = models.find(item => item.id === 'shockwave');
  const card = share.detail(model);
  const options = Object.fromEntries(new URLSearchParams(card.path.split('?')[1]));
  assert.equal(options.tab, 'info');
  let definition;
  global.Page = value => { definition = value; };
  global.wx = {setNavigationBarTitle(){}, showShareMenu(){}};
  global.getApp = () => ({store:{snapshot:()=>({items:[{id:'private-item',modelId:model.id,variantId:model.variants[0].id,quantity:1,note:'PRIVATE',photos:[]}],reviews:[],wanted:[],collectionSets:[]})},publicReviews:null});
  const pagePath = require.resolve('../miniprogram/pages/detail/detail');
  delete require.cache[pagePath];
  require(pagePath);
  const page = Object.assign({}, definition, {data:JSON.parse(JSON.stringify(definition.data)),setData(update){Object.assign(this.data,update);}});
  page.onLoad(options);
  assert.equal(page.data.activeTab, 'info');
  assert.equal(page.data.note, 'PRIVATE'); // local records remain available but aren't the landing panel
  assert.equal(share.detailTimeline(model).query, card.path.split('?')[1]);
});
