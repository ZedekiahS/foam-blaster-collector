'use strict';
const test=require('node:test'), assert=require('node:assert/strict'), fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..');
const personal=path.join(root,'outputs/nerf-miniapp');
const company=path.join(root,'outputs/nerf-miniapp-company');

test('个人版评分导入公司版后，删除同型号的公开评价不丢失私人评分和历史', async t => {
  function localStore(edition) {
    const { models } = require(path.join(edition, 'miniprogram/data/unified-catalog'));
    const { createStore } = require(path.join(edition, 'miniprogram/core/store'));
    return createStore({ get() {}, set() {} }, models);
  }
  const original = localStore(personal);
  const modelId = 'retaliator', variantId = 'retaliator-au';
  for (const score of [5, 2]) original.saveReview({ modelId, variantId, score }, true);
  const store = localStore(company);
  store.restoreBackup(JSON.stringify(original.exportBackup()), true);
  const mine = { score: 7, text: '公开评价' };
  let removed;
  const app = { store, publicReviews: {
    async list() { return { mine, count: 1, average: 7, comments: [] }; },
    async remove(input) { removed = input.modelId; return { mine: null, count: 0, average: null, comments: [] }; }
  } };
  let page, modal;
  global.getApp = () => app;
  global.Page = definition => { page = { ...definition, setData(changes) { Object.assign(this.data, changes); } }; };
  global.wx = { setNavigationBarTitle() {}, showToast() {}, showModal(options) { modal = options; } };
  t.after(() => { delete global.getApp; delete global.Page; delete global.wx; });
  require(path.join(company, 'miniprogram/pages/detail/detail'));
  page.onLoad({ id: modelId, variant: variantId });
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(page.data.publicMine.score, 7);
  page.removeReview();
  await modal.success({ confirm: true });
  assert.equal(removed, modelId);
  assert.equal(page.data.publicMine, null);
  assert.deepEqual(store.snapshot().reviews, original.snapshot().reviews);
  assert.deepEqual(store.snapshot().items, original.snapshot().items);
});

test('两版图鉴能搜到详情展示的中文弹种，英文搜索不受影响', () => {
  for (const edition of [personal, company]) {
    const { models } = require(path.join(edition, 'miniprogram/data/unified-catalog'));
    const { getProductDetails } = require(path.join(edition, 'miniprogram/data/product-details'));
    const { filterBrandModels } = require(path.join(edition, 'miniprogram/core/multibrand-catalog'));
    for (const [brand, ammo] of [['dart-zone', '全长软弹'], ['xshot', 'XSHOT 泡棉软弹'], ['nerf', 'N1 软弹']]) {
      const displayed = models.filter(model => model.brandId === brand && getProductDetails(model).facts.some(
        fact => fact.title === '适用弹种' && fact.value.includes(ammo)));
      assert.ok(displayed.length > 0);
      const results = filterBrandModels(models, brand, {}, ammo);
      assert.deepEqual(displayed.filter(model => !results.includes(model)).map(model => model.id), [], ammo);
    }
    assert.equal(filterBrandModels(models, 'dart-zone', {}, 'full length darts').length > 0, true);
  }
});

test('两版详情移除引用标记并保留产品编号、随附件和动力筛选依据', () => {
  for (const edition of [personal, company]) {
    const { models } = require(path.join(edition, 'miniprogram/data/unified-catalog'));
    const { getProductDetails, getFilterSpecs } = require(path.join(edition, 'miniprogram/data/product-details'));
    for (const model of models) {
      for (const fact of getProductDetails(model).facts) assert.doesNotMatch(String(fact.value), /\{\{cite web|&#9[13];/, model.id);
    }
    assert.equal(getFilterSpecs('dart-zone-ptt-talon').n, '6330');
    assert.equal(getFilterSpecs('nerf-dir-mega-mastodon-35457').f, '全自动');
    assert.equal(getFilterSpecs('nerf-dir-clear-shot-26846').k, '1 Clear Shot、1 Clear Shot 瞄具、4 Zombie Strike 软弹');
  }
});

test('两版 Mega 系列去掉重复前缀，保留分支、扳机说明和系列筛选', () => {
  for (const edition of [personal, company]) {
    const { models, getModel } = require(path.join(edition, 'miniprogram/data/unified-catalog'));
    const { filterBrandModels } = require(path.join(edition, 'miniprogram/core/multibrand-catalog'));
    const elite = 'N-Strike Elite Mega';
    const both = 'N-Strike Elite Mega / N-Strike Mega';
    assert.equal(getModel('nerf-dir-cycloneshock-29530').series, both);
    assert.equal(getModel('nerf-dir-rotofury-30064').series, both + ' (gray trigger)');
    assert.equal(getModel('nerf-dir-bigshock-30203').series, 'N-Strike Mega');
    assert.equal(getModel('nerf-dir-bowstrike-35515').series, 'N-Strike / N-Strike Elite');
    const filtered = filterBrandModels(models, 'nerf', { series: elite }, '');
    assert.deepEqual(filtered.map(model => model.name).sort(), ['Lightning Bow', 'Magnus', 'Mega ThunderBow']);
    assert.ok(filterBrandModels(models, 'nerf', {}, 'N-Strike Mega CycloneShock').some(model => model.id === 'nerf-dir-cycloneshock-29530'));
  }
});

test('两版设置与收藏集的按钮宽度能覆盖微信 style v2 的默认宽度', () => {
  for (const edition of [personal, company]) {
    const styles = page => fs.readFileSync(path.join(edition, 'miniprogram/pages', page, page + '.wxss'), 'utf8');
    // 单个类的优先级低于微信的默认按钮选择器，需带上所在区域的类。
    function checkWidth(css, scope, actions, width) {
      for (const action of actions) {
        const rule = new RegExp('\\.' + scope + '\\s+\\.' + action + '\\s*(?:,[^{}]*)?\\{(?:[^}]*;)?\\s*width:\\s*' + width + '\\s*[;}]');
        assert.match(css, rule, edition + ' ' + action);
      }
    }
    checkWidth(styles('about'), 'card', ['primary', 'backup-toggle', 'credit-toggle'], '100%');
    const set = styles('collection-set');
    checkWidth(set, 'collection-set-page', ['clear-date', 'result-action', 'remove-target'], 'auto');
    checkWidth(set, 'collection-set-page', ['retry-images', 'save-set', 'delete-set'], '100%');
  }
});

test('personal package excludes public UGC routes, cloud clients and community functions',()=>{
  const app=JSON.parse(fs.readFileSync(path.join(personal,'miniprogram/app.json'),'utf8'));
  assert.equal(app.tabBar.list.length,3);
  assert.ok(!app.pages.some(page=>/forum|community/.test(page)));
  const files=dir=>fs.readdirSync(dir,{withFileTypes:true}).flatMap(e=>e.isDirectory()?files(path.join(dir,e.name)):[path.join(dir,e.name)]);
  for(const file of files(path.join(personal,'miniprogram')).filter(f=>f.endsWith('.js'))) {
    assert.doesNotMatch(fs.readFileSync(file,'utf8'),/wx\.cloud|createPublicReviews|createCommunity/);
  }
  assert.ok(!fs.existsSync(path.join(personal,'cloudfunctions')));
});
test('company retains independent forum and model reviews and cannot upload with personal AppID',()=>{
  const app=JSON.parse(fs.readFileSync(path.join(company,'miniprogram/app.json'),'utf8'));
  assert.equal(app.tabBar.list.length,4);
  assert.ok(app.pages.includes('pages/forum/forum'));
  for (const name of ['community','publicReviews']) assert.ok(fs.existsSync(path.join(company,'cloudfunctions',name,'index.js')));
  const p=JSON.parse(fs.readFileSync(path.join(personal,'project.config.json'),'utf8'));
  const c=JSON.parse(fs.readFileSync(path.join(company,'project.config.json'),'utf8'));
  assert.notEqual(p.appid,c.appid);
});

test('新增目录型号缺少参数快照时仍能生成详情和审计结果', () => {
  const vm = require('node:vm');
  const script = path.join(root, 'work/build-product-details.js');
  const localRequire = require('node:module').createRequire(script);
  const extra = { id:'new-model-without-snapshot', brandId:'xshot' };
  const output = new Map();
  function requireForBuild(name) {
    if (name === 'node:fs') return {
      mkdirSync() {},
      writeFileSync(file, text) { output.set(path.basename(file), text); }
    };
    if (path.basename(name) === 'unified-catalog.js') {
      return { models: localRequire(name).models.concat(extra) };
    }
    return localRequire(name);
  }
  vm.runInNewContext(fs.readFileSync(script,'utf8'), {
    require:requireForBuild, process:{argv:[]}, Buffer, console:{log(){}}
  }, {filename:script});
  const generated = {exports:{}};
  vm.runInNewContext(output.get('product-details.js'), {module:generated});
  const details = generated.exports.getProductDetails(extra);
  assert.equal(details.facts.length, 0);
  const audit = JSON.parse(output.get('battery-data-audit.json'));
  assert.equal(audit.entries[extra.id].basis, 'unknown');
});
test('both editions inject page code on demand and upload only reachable code', () => {
  for (const edition of [personal, company]) {
    const appRoot = path.join(edition, 'miniprogram');
    const app = JSON.parse(fs.readFileSync(path.join(appRoot, 'app.json'), 'utf8'));
    assert.equal(app.lazyCodeLoading, 'requiredComponents', edition);
    const config = JSON.parse(fs.readFileSync(path.join(edition, 'project.config.json'), 'utf8'));
    const ignored = new Set(config.packOptions.ignore.filter(item => item.type === 'file').map(item => item.value));
    // Everything app.js or a registered page requires must stay in the upload.
    const reachable = new Set();
    const visit = file => {
      if (reachable.has(file) || !fs.existsSync(file)) return;
      reachable.add(file);
      for (const [, spec] of fs.readFileSync(file, 'utf8').matchAll(/require\(\s*['"](\.[^'"]+)['"]\s*\)/g)) {
        const target = path.resolve(path.dirname(file), spec);
        visit(target.endsWith('.js') ? target : target + '.js');
      }
    };
    ['app.js'].concat(app.pages.map(page => page + '.js')).forEach(entry => visit(path.join(appRoot, entry)));
    for (const file of reachable) assert.ok(!ignored.has(path.relative(appRoot, file).split(path.sep).join('/')), 'reachable file ignored: ' + file);
    // Unregistered pages cannot be opened, so none of their files are uploaded.
    for (const dir of fs.readdirSync(path.join(appRoot, 'pages'))) {
      if (app.pages.includes('pages/' + dir + '/' + dir)) continue;
      for (const file of fs.readdirSync(path.join(appRoot, 'pages', dir))) assert.ok(ignored.has('pages/' + dir + '/' + file), 'unregistered page uploaded: ' + dir + '/' + file);
    }
    assert.ok(fs.statSync(path.join(appRoot, 'assets/arena-hero.jpg')).size < 100 * 1024, 'hero image stays compact');
  }
});
