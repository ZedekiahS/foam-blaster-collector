'use strict';

// Actual CommonJS Page/App modules with a small synchronous-storage/file-system WeChat mock.
// Run with `node tests/pages.test.js`; no DevTools or third-party packages are needed.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { models, meta: unifiedMeta } = require('../miniprogram/data/unified-catalog');
const { getProductDetails, detailCount } = require('../miniprogram/data/product-details');
const { meta: directoryMeta } = require('../miniprogram/data/directory');
const { meta: normalizedMeta } = require('../miniprogram/data/normalized-directory');
const { STORAGE_KEY } = require('../miniprogram/core/store');
const photoTools = require('../miniprogram/utils/photos');
const ui = require('../miniprogram/utils/ui');
const model = models.find(entry => entry.id === 'shockwave');
const variant = model.variants[0];

function clone(value) { return JSON.parse(JSON.stringify(value)); }
function event(field, value) { return { currentTarget: { dataset: { field } }, detail: { value } }; }
function dataset(values) { return { currentTarget: { dataset: values } }; }

function capture(modulePath, registration) {
  let definition;
  global[registration] = value => { definition = value; };
  delete require.cache[require.resolve(modulePath)];
  require(modulePath);
  assert.ok(definition, modulePath + ' must register ' + registration);
  return definition;
}

function harness(raw) {
  const h = { storage: new Map(), cloudReviews: new Map(), cloudForum: [], cloudReplies: [], cloudReports: [], cloudProfile: { nickname: '玩家', avatarUrl: '', isAdmin: true }, writes: 0, failWrites: false, failReads: false, toasts: [], unlinked: [], files: new Set(), saveCount: 0, privacyCalls: 0, compressions: [], savedTempPaths: [], mediaFiles: [{ tempFilePath: 'temp://one.jpg', size: 100 }], modalConfirm: true };
  if (raw !== undefined) h.storage.set(STORAGE_KEY, clone(raw));
  h.fs = {
    saveFile(options) {
      h.savedTempPaths.push(options.tempFilePath);
      const path = 'saved://photo-' + (++h.saveCount) + '.jpg';
      h.files.add(path);
      options.success({ savedFilePath: path });
    },
    unlink(options) { h.unlinked.push(options.filePath); h.files.delete(options.filePath); if (options.success) options.success({}); },
    access(options) { if (h.files.has(options.path)) options.success({}); else options.fail({ errMsg: 'missing file' }); }
  };
  h.wx = {
    getStorageSync(key) { if (h.failReads) throw new Error('read failed'); return h.storage.has(key) ? clone(h.storage.get(key)) : ''; },
    setStorageSync(key, value) { if (h.failWrites) throw new Error('storage full'); h.storage.set(key, clone(value)); h.writes++; },
    setNavigationBarTitle(options) { h.title = options.title; },
    showToast(options) { h.toasts.push(options); },
    enableAlertBeforeUnload(options) { h.leaveMessage = options.message; },
    disableAlertBeforeUnload() { h.leaveMessage = ''; },
    showModal(options) { options.success({ confirm: h.modalConfirm, cancel: !h.modalConfirm }); },
    navigateTo(options) { h.navigation = options.url; },
    navigateBack() { h.wentBack = true; },
    switchTab(options) { h.navigation = options.url; },
    setClipboardData(options) { h.clipboard = options.data; },
    previewImage(options) { h.preview = options; },
    requirePrivacyAuthorize(options) { h.privacyCalls++; options.success({}); },
    chooseMedia(options) { h.chooseOptions = options; options.success({ tempFiles: h.mediaFiles }); },
    compressImage(options) { h.compressions.push({ src: options.src, quality: options.quality }); options.success({ tempFilePath: 'compressed://' + h.compressions.length + '.jpg' }); },
    getFileSystemManager() { return h.fs; },
    cloud: {
      init() { h.cloudInitialized = true; },
      uploadFile() { return Promise.resolve({ fileID: 'cloud://community-avatar.jpg' }); },
      callFunction(options) {
        const data = options.data || {};
        if (options.name === 'community') {
          if (data.action === 'profile') return Promise.resolve({ result: h.cloudProfile });
          if (data.action === 'saveProfile') {
            h.cloudProfile = data.avatarChanged === false
              ? { ...h.cloudProfile, nickname: data.nickname }
              : { nickname: data.nickname, avatarUrl: data.avatarUrl || '', isAdmin: true };
            return Promise.resolve({ result: h.cloudProfile });
          }
          if (data.action === 'publish') h.cloudForum.unshift({ id: 'topic-' + (h.cloudForum.length + 1), category: data.category, title: data.title, modelId: data.modelId || '', text: data.text, date: new Date().toISOString(), mine: true, replyCount: 0, authorName: h.cloudProfile.nickname, avatarUrl: h.cloudProfile.avatarUrl });
          if (data.action === 'thread') return Promise.resolve({ result: { available: true, post: h.cloudForum.find(post => post.id === data.id) || null, replies: h.cloudReplies.filter(reply => reply.postId === data.id) } });
          if (data.action === 'reply') {
            const post = h.cloudForum.find(item => item.id === data.postId);
            const reply = { id: 'reply-' + (h.cloudReplies.length + 1), postId: data.postId, text: data.text, date: new Date().toISOString(), mine: true, authorName: h.cloudProfile.nickname, avatarUrl: h.cloudProfile.avatarUrl };
            h.cloudReplies.push(reply); if (post) post.replyCount++;
            return Promise.resolve({ result: { available: true, post, replies: h.cloudReplies.filter(item => item.postId === data.postId) } });
          }
          if (data.action === 'delete') {
            if (data.targetType === 'reply') {
              const reply = h.cloudReplies.find(item => item.id === data.targetId);
              h.cloudReplies = h.cloudReplies.filter(item => item.id !== data.targetId);
              const post = reply && h.cloudForum.find(item => item.id === reply.postId);
              if (post) post.replyCount = Math.max(0, post.replyCount - 1);
            } else h.cloudForum = h.cloudForum.filter(item => item.id !== data.targetId);
            return Promise.resolve({ result: { ok: true } });
          }
          if (data.action === 'report') {
            const target = data.targetType === 'reply' ? h.cloudReplies.find(item => item.id === data.targetId) : h.cloudForum.find(item => item.id === data.targetId);
            h.cloudReports.unshift({ id: 'report-' + (h.cloudReports.length + 1), targetId: data.targetId, targetType: data.targetType, reason: data.reason, status: 'pending', date: new Date().toISOString(), targetTitle: target && target.title || '', targetText: target && target.text || '' });
            return Promise.resolve({ result: { ok: true } });
          }
          if (data.action === 'moderationList') return Promise.resolve({ result: { available: true, reports: h.cloudReports.filter(item => item.status === 'pending') } });
          if (data.action === 'moderate') {
            const report = h.cloudReports.find(item => item.id === data.reportId);
            if (report) report.status = data.decision === 'remove' ? 'removed' : 'dismissed';
            if (report && data.decision === 'remove') {
              if (report.targetType === 'reply') h.cloudReplies = h.cloudReplies.filter(item => item.id !== report.targetId);
              else h.cloudForum = h.cloudForum.filter(item => item.id !== report.targetId);
            }
            return Promise.resolve({ result: { available: true, reports: h.cloudReports.filter(item => item.status === 'pending') } });
          }
          return Promise.resolve({ result: { available: true, posts: h.cloudForum } });
        }
        if (data.action === 'feed') return Promise.resolve({ result: { available: true, posts: Array.from(h.cloudReviews.entries()).map(([modelId, record]) => Object.assign({ modelId }, record)) } });
        if (data.action === 'report') return Promise.resolve({ result: { ok: true } });
        if (data.action === 'delete') h.cloudReviews.delete(data.modelId);
        if (data.action === 'save') h.cloudReviews.set(data.modelId, { id: 'mine-' + data.modelId, score: data.score, text: data.text, date: new Date().toISOString(), mine: true });
        const record = h.cloudReviews.get(data.modelId);
        return Promise.resolve({ result: { available: true, average: record ? record.score : null, count: record ? 1 : 0, comments: record ? [record] : [], mine: record || null } });
      }
    }
  };
  global.wx = h.wx;
  const definition = capture('../miniprogram/app', 'App');
  h.app = Object.assign({}, definition, { filters: {} });
  global.getApp = () => h.app;
  h.app.onLaunch();
  return h;
}

function page(name, options) {
  const definition = capture('../miniprogram/pages/' + name + '/' + name, 'Page');
  const instance = Object.assign({}, definition, {
    data: clone(definition.data),
    writesAfterUnload: 0,
    setData(values) {
      if (this.testUnloaded) this.writesAfterUnload++;
      Object.keys(values).forEach(path => {
        const parts = path.replace(/\[(\d+)\]/g, '.$1').split('.');
        let target = this.data;
        parts.slice(0, -1).forEach(key => { target = target[key]; });
        target[parts[parts.length - 1]] = values[path];
      });
    }
  });
  if (instance.onLoad) instance.onLoad(options || {});
  return instance;
}

function detail(options) {
  return page('detail', Object.assign({ id: model.id, variant: variant.id }, options));
}

function saveItem(h, options) {
  return h.app.store.saveItem(Object.assign({ modelId: model.id, variantId: variant.id, quantity: 1, note: '', photos: [] }, options));
}

function unload(instance) {
  instance.testUnloaded = true;
  if (instance.onUnload) instance.onUnload();
}

test('图鉴首次有图优先，切换品牌、重进和重启后沿用最后一次选择', () => {
  const h = harness();
  const view = page('catalog', { brand: 'nerf' });
  view.onShow();
  assert.equal(view.data.sortKey, 'images');
  assert.match(view.data.groups[0].subgroups[0].items[0].cover.src, /^\/assets\/open\//);
  assert.equal(h.writes, 0);
  view.sort(dataset({ sort: 'newest' }));
  view.switchBrand(dataset({ brand: 'xshot' }));
  assert.equal(view.data.sortKey, 'newest');
  assert.equal(page('catalog', { brand: 'nerf' }).data.sortKey, 'newest');
  const restarted = harness();
  restarted.storage = h.storage;
  const next = page('catalog', { brand: 'dart-zone' });
  assert.equal(next.data.sortKey, 'newest');
  for (const sort of ['rating', 'images', 'series']) {
    next.sort(dataset({ sort }));
    assert.equal(restarted.storage.get('nerf-atlas.catalog-sort.v1'), sort);
  }
  assert.equal(restarted.storage.has(STORAGE_KEY), false);
  const again = harness();
  again.storage = restarted.storage;
  const grouped = page('catalog');
  grouped.onShow();
  assert.equal(grouped.data.sortKey, 'series');
  assert.ok(grouped.data.groups.length > 1);
});

test('图鉴忽略不支持的排序，偏好读写失败不影响浏览和收藏', () => {
  const h = harness();
  h.storage.set('nerf-atlas.catalog-sort.v1', 'name');
  assert.equal(page('catalog').data.sortKey, 'images');
  h.failReads = true;
  const view = page('catalog');
  view.onShow();
  assert.equal(view.data.sortKey, 'images');
  assert.ok(view.data.visibleCount > 0);
  assert.match(h.toasts.at(-1).title, /排序/);
  h.failReads = false;
  h.failWrites = true;
  view.sort(dataset({ sort: 'series' }));
  assert.match(h.toasts.at(-1).title, /仅本次/);
  assert.equal(view.data.sortKey, 'series');
  assert.equal(page('catalog').data.sortKey, 'series');
  assert.equal(h.storage.get('nerf-atlas.catalog-sort.v1'), 'name');
  assert.equal(h.app.storageError, '');
  h.failWrites = false;
  saveItem(h);
  assert.equal(h.app.store.snapshot().items.length, 1);
});

test('品牌首页进入独立图鉴，NERF 可按主系列与子系列浏览', () => {
  const h=harness();const home=page('brands');home.onShow();
  assert.equal(home.data.brands.length,3);
  assert.equal(home.data.brands.find(brand=>brand.id==='nerf').modelCount,731);
  assert.equal(home.data.brands.find(brand=>brand.id==='dart-zone').modelCount,102);
  assert.equal(home.data.brands.find(brand=>brand.id==='xshot').modelCount,64);
  home.open(dataset({brand:'dart-zone'}));assert.match(h.navigation,/brand=dart-zone/);
  const p=page('catalog',{brand:'nerf'});p.onShow();
  p.sort(dataset({sort:'series'}));
  assert.equal(p.data.resultCount,unifiedMeta.byBrand.nerf.mainModels);
  assert.ok(p.data.visibleCount<p.data.resultCount);
  while (!p.data.groups.some(group=>group.label==='RIVAL') && p.data.hasMore) p.more();
  const rivalGroup=p.data.groups.find(group=>group.label==='RIVAL');
  assert.ok(rivalGroup&&rivalGroup.count>20);
  p.series(dataset({series:rivalGroup.key}));
  const rivalSubgroups=p.data.groups.flatMap(group=>group.subgroups).map(group=>group.label).join(' ');
  assert.match(rivalSubgroups,/Edge/i);assert.match(rivalSubgroups,/Phantom Corps/i);
  p.search({detail:{value:'LongStrike CS-6'}});assert.ok(p.data.groups.flatMap(group=>group.subgroups.flatMap(subgroup=>subgroup.items)).some(entry=>entry.name==='LongStrike CS-6'));
  p.search({detail:{value:'AccuTrooper'}});assert.equal(p.data.resultCount,1);
  p.clear();assert.equal(p.data.resultCount,unifiedMeta.byBrand.nerf.mainModels);assert.equal(p.data.query,'');
  p.sort(dataset({sort:'newest'}));
  assert.equal(p.data.sortKey,'newest');
  assert.equal(p.data.groups.length,1);
  assert.equal(p.data.groups[0].label,'');
  const sortedCards=p.data.groups.flatMap(group=>group.subgroups.flatMap(subgroup=>subgroup.items));
  assert.ok(sortedCards.slice(1).every((entry,index)=>sortedCards[index].releaseYear>=entry.releaseYear));
  p.sort(dataset({sort:'series'}));assert.equal(p.data.sortKey,'series');assert.ok(p.data.groups.length>1);
});

test('图鉴单条结果占整行，清除搜索词保留当前品牌和筛选', () => {
  const h = harness();
  const view = page('catalog', { brand: 'nerf' });
  view.onShow();
  view.quick(dataset({ key: 'collection', value: 'missing' }));
  const count = view.data.resultCount;
  view.search({ detail: { value: 'Shockwave' } });
  assert.equal(view.data.resultCount, 1);
  assert.equal(view.data.groups[0].subgroups[0].items.length, 1);
  const markup = fs.readFileSync(require.resolve('../miniprogram/pages/catalog/catalog.wxml'), 'utf8');
  assert.match(markup, /subgroup\.items\.length === 1 \? 'single-card-grid'/);
  view.clearSearch();
  assert.equal(view.data.query, '');
  assert.equal(h.app.catalogQueryByBrand.nerf, '');
  assert.equal(view.data.filters.collection, 'missing');
  assert.equal(view.data.resultCount, count);
});

test('首页按品牌汇总可见型号，展开收藏明细保留实物和版本计数', () => {
  const h = harness();
  saveItem(h, { quantity: 3 });
  const home = page('brands');
  home.onShow();
  const collection = page('collection');
  collection.onShow();
  assert.equal(home.data.modelCount, collection.data.modelTotal);
  assert.equal(collection.data.showBrands, false);
  collection.toggleBrands();
  assert.equal(collection.data.showBrands, true);
  assert.equal(collection.data.brandProgress.find(row => row.id === 'nerf').modelCount, 1);
  collection.toggleBrands();
  assert.equal(collection.data.showBrands, false);
  assert.equal(collection.data.stats.itemCount, 3);
  assert.equal(collection.data.stats.variantCount, 1);
});

test('图鉴默认首屏限制产品卡片数量并支持继续加载', () => {
  harness();
  const view = page('catalog', { brand: 'nerf' });
  view.onShow();
  const initialCount = view.data.visibleCount;
  assert.ok(initialCount > 0 && initialCount <= 32, '首屏不应创建超过 32 张产品卡片，实际为 ' + initialCount);
  assert.equal(view.data.hasMore, true);
  view.more();
  assert.ok(view.data.visibleCount > initialCount);
  assert.ok(view.data.visibleCount <= 64);
});

test('收藏和想收可混合三个品牌，并保留文字与形状区分', () => {
  const h = harness();
  const selected = ['nerf', 'dart-zone', 'xshot'].map(brandId => models.find(entry => entry.brandId === brandId && entry.projectileKind !== 'gel'));
  selected.forEach(entry => {
    h.app.store.saveItem({ modelId: entry.id, variantId: entry.variants[0].id, quantity: 1, note: '', photos: [] });
    h.app.store.toggleWanted(entry.variants[0].id);
  });
  const collection = page('collection'); collection.onShow();
  assert.equal(collection.data.items.length, 3);
  assert.deepEqual(new Set(collection.data.items.map(item => item.brandLabel)), new Set(['NERF', 'DART ZONE', 'XSHOT']));
  assert.ok(collection.data.items.every(item => /^brand-/.test(item.brandClass)));
  assert.equal(collection.data.brandProgress.filter(item => item.modelCount === 1).length, 3);
  const wanted = page('wanted'); wanted.onShow();
  assert.equal(wanted.data.entries.length, 3);
  assert.deepEqual(new Set(wanted.data.entries.map(item => item.brandLabel)), new Set(['NERF', 'DART ZONE', 'XSHOT']));
  assert.ok(wanted.data.entries.every(item => /^brand-/.test(item.brandClass)));
});

test('自定义收藏集按目标型号计算进度并从目标进入收藏详情', () => {
  const h = harness();
  const targets = models.filter(entry => entry.projectileKind !== 'gel').slice(0, 2);
  const set = h.app.store.saveCollectionSet({ name: '明年前完成', targetDate: '2027-01-01', modelIds: targets.map(entry => entry.id) });
  const collection = page('collection'); collection.onShow();
  assert.equal(collection.data.collectionSets.length, 1);
  assert.equal(collection.data.collectionSets[0].ownedCount, 0);
  assert.equal(collection.data.collectionSets[0].modelCount, 2);
  collection.openSet(dataset({ id: set.id }));
  assert.equal(h.navigation, '/pages/collection-set/collection-set?id=' + encodeURIComponent(set.id));

  const editor = page('collection-set', { id: set.id });
  assert.equal(editor.data.selected.length, 2);
  editor.openModel(dataset({ id: targets[0].id }));
  assert.match(h.navigation, new RegExp('detail\\.html|/pages/detail/detail'));
  assert.match(h.navigation, /tab=collection/);
  h.app.store.saveItem({ modelId: targets[0].id, variantId: targets[0].variants[0].id, quantity: 1, note: '', photos: [] });
  editor.onShow();
  assert.equal(editor.data.ownedCount, 1);
  assert.equal(editor.data.progress, 50);
  collection.onShow();
  assert.equal(collection.data.collectionSets[0].ownedCount, 1);
});

test('底部导航保持四个一级入口，想收与拍照识别入口收进其他', async () => {
  const config = JSON.parse(fs.readFileSync(require.resolve('../miniprogram/app.json'), 'utf8'));
  assert.deepEqual(config.tabBar.list.map(item => item.text), ['图鉴', '我的收藏', '论坛', '其他']);
  const catalogMarkup = fs.readFileSync(require.resolve('../miniprogram/pages/catalog/catalog.wxml'), 'utf8');
  assert.deepEqual(Array.from(catalogMarkup.matchAll(/<text>(图鉴|我的收藏|论坛|其他)<\/text>/g), match => match[1]), ['图鉴', '我的收藏', '论坛', '其他']);
  assert.ok(config.pages.includes('pages/wanted/wanted'));
  assert.equal(config.pages.includes('pages/recognition/recognition'), false);
  assert.ok(config.pages.includes('pages/collection-set/collection-set'));

  const h = harness();
  h.app.store.toggleWanted(variant.id);
  const more = page('more'); await more.onShow();
  assert.equal(more.data.wantedCount, 1);
  assert.equal(more.data.profile.isAdmin, true);
  more.wanted(); assert.equal(h.navigation, '/pages/wanted/wanted');
  more.recognize(); assert.equal(h.toasts.at(-1).title, '拍照识别即将开放');
  more.forumProfile(); assert.equal(h.navigation, '/pages/community-profile/community-profile');
  more.communityAdmin(); assert.equal(h.navigation, '/pages/community-admin/community-admin');

  const forum = page('forum');
  forum.toggleComposer();
  assert.equal(forum.data.composerOpen, true);
  assert.equal(config.pages.includes('pages/forum-thread/forum-thread'), true);
  assert.equal(config.pages.includes('pages/community-profile/community-profile'), true);
  assert.equal(config.pages.includes('pages/community-admin/community-admin'), true);
  assert.equal(detail({ tab: 'review' }).data.activeTab, 'experience');

});

test('发帖失败保留草稿和请求标识，再写同文或修改草稿会生成新标识', async context => {
  const h = harness();
  const forum = page('forum');
  const attempts = [];
  const call = h.wx.cloud.callFunction;
  let loseResponse = true;
  context.mock.method(console, 'error', () => {});
  h.wx.cloud.callFunction = async options => {
    const result = await call(options);
    if (options.data.action === 'publish') {
      attempts.push(options.data.requestId);
      if (loseResponse) {
        loseResponse = false;
        throw new Error('response lost');
      }
    }
    return result;
  };
  function enterDraft() {
    forum.input(event('title', '收藏交流'));
    forum.input(event('text', '我的收藏'));
  }
  enterDraft();
  await forum.publish();
  assert.ok(forum.data.error);
  assert.equal(forum.data.text, '我的收藏');
  await forum.publish();
  assert.ok(attempts[0], '发往云函数的请求必须带标识');
  assert.equal(attempts[1], attempts[0]);
  assert.equal(forum.data.text, '');

  enterDraft();
  loseResponse = true;
  await forum.publish();
  assert.notEqual(attempts[2], attempts[0], '主动再发同文是一条新主题');
  forum.input(event('text', '更换了正文'));
  await forum.publish();
  assert.notEqual(attempts[3], attempts[2], '修改草稿后不能再用旧请求标识');
});

test('发帖进行中重复点击只发起一次请求', async () => {
  const h = harness();
  const forum = page('forum');
  const call = h.wx.cloud.callFunction;
  let requests = 0;
  h.wx.cloud.callFunction = options => {
    if (options.data.action === 'publish') requests++;
    return call(options);
  };
  forum.input(event('title', '收藏交流'));
  forum.input(event('text', '我的收藏'));
  await Promise.all([forum.publish(), forum.publish()]);
  assert.equal(requests, 1);
});

test('更多主题加载失败时提示留在列表底部，重试仍接着加载后续帖子', async () => {
  const h = harness();
  const forum = page('forum');
  const post = id => ({ id, category: 'discussion', title: id, text: id, date: '', mine: false });
  const cursor = { time: 1, id: 'a' };
  const requests = [];
  h.app.community.list = async () => ({ available: true, posts: [post('a')], nextCursor: cursor });
  await forum.load();
  h.app.community.list = async () => { throw new Error('网络中断'); };
  await forum.loadMore();
  assert.equal(forum.data.loadError, '网络中断');
  assert.equal(forum.data.retryAppend, true);
  h.app.community.list = async input => { requests.push(input.cursor); return { available: true, posts: [post('b')] }; };
  await forum.retryLoad();
  assert.deepEqual(requests, [cursor]);
  assert.deepEqual(forum.data.posts.map(item => item.id), ['a', 'b']);
  h.app.community.list = async () => { throw new Error('网络中断'); };
  await forum.load();
  assert.equal(forum.data.retryAppend, false, '整页刷新失败的提示仍在顶部');
});

test('主题明确下架时清空正文和回复，迟到的发布结果不能恢复旧页面', async () => {
  const h = harness();
  const thread = page('forum-thread', { id: 'topic' });
  const content = { post: {id:'topic',text:'正文'}, replies:[{id:'recent'}], nextCursor:{ time:1,id:'recent' } };
  h.wx.cloud.callFunction = async () => ({result:content});
  await thread.load();
  thread.input({detail:{value:'待发布'}});
  let finish;
  h.app.community.reply = () => new Promise(resolve => { finish = resolve; });
  const send = thread.reply();
  h.wx.cloud.callFunction = async () => ({result:{error:'主题已撤下。',code:'THREAD_GONE'}});
  await thread.olderReplies();
  finish(content);
  await send;
  assert.equal(thread.data.post, null);
  assert.deepEqual(thread.data.replies, []);
  assert.equal(thread.data.nextCursor, null);
  assert.equal(thread.data.replyText, '');
  assert.equal(thread.data.retryOlder, false);
  assert.equal(thread.data.publishing, false);
  assert.match(thread.data.loadError, /已撤下/);
  assert.equal(h.toasts.length, 0);
});

test('普通网络故障保留主题与草稿，回复确认主题消失时忽略迟到的刷新', async () => {
  const h = harness();
  const thread = page('forum-thread', { id:'topic' });
  const content = {post:{id:'topic'},replies:[{id:'recent'}]};
  h.app.community.thread = async () => content;
  await thread.load();
  thread.input({detail:{value:'草稿'}});
  h.app.community.thread = async () => { throw new Error('断网'); };
  await thread.load();
  assert.equal(thread.data.post.id, 'topic');
  assert.equal(thread.data.replyText, '草稿');
  let finish;
  h.app.community.thread = () => new Promise(resolve => { finish = resolve; });
  const refresh = thread.load();
  h.wx.cloud.callFunction = async () => ({result:{error:'主题不存在或已被移除。',code:'THREAD_GONE'}});
  await thread.reply();
  finish(content);
  await refresh;
  assert.equal(thread.data.post, null);
  assert.deepEqual(thread.data.replies, []);
  assert.match(thread.data.loadError, /已被移除/);
});

test('更早回复加载失败时在回复区重试原游标，首屏和整页刷新失败仍在顶部', async () => {
  const h = harness();
  const thread = page('forum-thread', { id: 'topic' });
  const cursor = { time: 1, id: 'recent' };
  const requests = [];
  let offline = true;
  h.app.community.thread = async input => {
    requests.push(input.cursor);
    if (offline) throw new Error('网络中断');
    return {
      post: { id: 'topic' },
      replies: [{ id: input.cursor ? 'older' : 'recent' }],
      nextCursor: input.cursor ? null : cursor
    };
  };
  await thread.load();
  assert.equal(thread.data.loadError, '网络中断');
  assert.equal(thread.data.retryOlder, false);
  offline = false;
  await thread.retryLoad();
  offline = true;
  await thread.olderReplies();
  assert.equal(thread.data.loadError, '网络中断');
  assert.equal(thread.data.retryOlder, true);
  assert.deepEqual(thread.data.replies.map(row => row.id), ['recent']);
  offline = false;
  await thread.retryLoad();
  assert.deepEqual(requests, [null, null, cursor, cursor]);
  assert.deepEqual(thread.data.replies.map(row => row.id), ['older', 'recent']);
  assert.equal(thread.data.loadError, '');
  offline = true;
  await thread.load();
  assert.equal(thread.data.retryOlder, false);
  assert.equal(thread.data.loadError, '网络中断');
  assert.equal(requests.at(-1), null);

  const markup = fs.readFileSync(require.resolve('../miniprogram/pages/forum-thread/forum-thread.wxml'), 'utf8');
  assert.match(markup, /loadError && !retryOlder[\s\S]*?class="card topic-main"/);
  assert.match(markup, /class="section-heading"[\s\S]*?loadError && retryOlder[\s\S]*?bindtap="retryLoad"[\s\S]*?class="reply-list"/);
});

test('帖子列表独立展示不可用和加载失败，重试读取时保留发帖草稿', async () => {
  const h = harness();
  const forum = page('forum');
  h.app.community.list = async () => ({ available: false, posts: [] });
  await forum.load();
  assert.equal(forum.data.available, false);
  h.app.community.list = async () => { throw new Error('列表读取失败'); };
  await forum.retryLoad();
  assert.equal(forum.data.loadError, '列表读取失败');
  h.app.community.list = async () => ({ available: true, posts: [] });
  await forum.retryLoad();
  assert.equal(forum.data.available, true);
  assert.equal(forum.data.loadError, '');
  forum.toggleComposer();
  forum.input(event('text', '保留的草稿'));
  await forum.publish();
  await forum.load();
  assert.ok(forum.data.error);
  assert.equal(forum.data.loadError, '');
  assert.equal(forum.data.text, '保留的草稿');
});

test('资料加载失败后重试读取用户资料，审核说明和真实昵称重新显示', async () => {
  const h = harness();
  const profile = page('community-profile');
  h.app.community.profile = async () => { throw new Error('连接失败'); };
  await profile.load();
  assert.equal(profile.data.loadError, '连接失败');
  h.app.community.profile = async () => ({ nickname: '玩家名字', avatarUrl: '', pendingAvatarUrl: 'cloud://pending', avatarStatus: 'pending' });
  await profile.load();
  assert.equal(profile.data.loadError, '');
  assert.equal(profile.data.nickname, '玩家名字');
  assert.match(profile.data.avatarNote, /审核中/);
});

test('论坛主题与型号评分分离，并支持独立主题、求购和回复', async () => {
  const h = harness();
  h.cloudReviews.set(model.id, { id: 'review-only', score: 9, text: '详情页里的评分', date: new Date().toISOString(), mine: true });
  const forum = page('forum');
  await forum.load();
  assert.deepEqual(forum.data.posts, []);
  assert.equal('reviewPosts' in forum.data, false);

  forum.input(event('title', '聊聊周末对战玩法'));
  forum.input(event('text', '这是论坛独立主题，不会写进型号评分。'));
  await forum.publish();
  assert.equal(forum.data.allPosts.length, 1);
  assert.equal(forum.data.allPosts[0].category, 'discussion');
  assert.equal(h.cloudReviews.get(model.id).text, '详情页里的评分');

  forum.chooseCategory(dataset({ category: 'wanted' }));
  forum.input(event('title', '求购基础版本'));
  forum.input(event('text', '接受正常使用痕迹。'));
  forum.input(event('query', model.name));
  forum.selectModel(dataset({ id: model.id }));
  await forum.publish();
  assert.equal(forum.data.allPosts[0].modelId, model.id);
  assert.equal(forum.data.allPosts[0].category, 'wanted');
  forum.selectSection(dataset({ section: 'all' }));
  assert.equal(forum.data.posts.length, 2);
  assert.deepEqual(new Set(forum.data.posts.map(post => post.category)), new Set(['discussion', 'wanted']));
  const forumMarkup = fs.readFileSync(require.resolve('../miniprogram/pages/forum/forum.wxml'), 'utf8');
  assert.doesNotMatch(forumMarkup, /data-section="wanted"|论坛资料与型号评分相互独立/);

  const thread = page('forum-thread', { id: forum.data.allPosts[0].id });
  await thread.load();
  thread.input({ detail: { value: '我有一个，私聊功能以后再考虑。' } });
  await thread.reply();
  assert.equal(thread.data.replies.length, 1);
  assert.equal(h.toasts.at(-1).title, '回复已发布');
});

test('云服务失败时不向用户展示微信内部错误', async () => {
  const originalWx = global.wx;
  const originalError = console.error;
  console.error = () => {};
  global.wx = { cloud: { callFunction() { return Promise.reject(new Error('cloud.callFunction:fail errCode -601034 raw trace')); } } };
  delete require.cache[require.resolve('../miniprogram/core/community')];
  delete require.cache[require.resolve('../miniprogram/core/public-reviews')];
  try {
    const community = require('../miniprogram/core/community').createCommunity();
    const reviews = require('../miniprogram/core/public-reviews').createPublicReviews();
    await assert.rejects(community.list(), { message: '论坛服务暂时不可用，请稍后重试。' });
    await assert.rejects(community.publish({ title: '主题', text: '正文' }), { message: '发布失败，请稍后重试。' });
    await assert.rejects(reviews.list(model.id), { message: '玩家评分暂时无法加载，请稍后重试。' });
    await assert.rejects(reviews.save({ modelId: model.id, score: 8, text: '体验' }), { message: '评分发布失败，请稍后重试。' });
  } finally {
    global.wx = originalWx;
    console.error = originalError;
  }
});

test('云函数拒绝原因原样展示给用户，便于修改后重试', async () => {
  const originalWx = global.wx;
  const refusal = '内容未通过安全检查，请修改后重试。';
  global.wx = { cloud: { callFunction() { return Promise.resolve({ result: { error: refusal } }); } } };
  delete require.cache[require.resolve('../miniprogram/core/community')];
  delete require.cache[require.resolve('../miniprogram/core/public-reviews')];
  try {
    const community = require('../miniprogram/core/community').createCommunity();
    const reviews = require('../miniprogram/core/public-reviews').createPublicReviews();
    await assert.rejects(community.publish({ title: '主题', text: '正文' }), { message: refusal });
    await assert.rejects(community.reply({ postId: 'post', text: '回复', requestId: 'r1' }), { message: refusal });
    await assert.rejects(community.moderate({ reportId: 'report', decision: 'remove' }), { message: refusal });
    await assert.rejects(reviews.save({ modelId: model.id, score: 8, text: '体验' }), { message: refusal });
    await assert.rejects(reviews.report({ id: 'a'.repeat(64) }), { message: refusal });
  } finally {
    global.wx = originalWx;
  }
});

test('论坛资料页显示待审核头像和审核结果说明', async () => {
  const h = harness();
  const pending = 'cloud://env-1.bucket/community-avatars/pending.jpg';
  h.cloudProfile = { nickname: '泡棉玩家', avatarUrl: 'cloud://env-1.bucket/community-avatars/old.jpg', avatarStatus: 'pending', pendingAvatarUrl: pending, isAdmin: false };
  const profile = page('community-profile');
  await profile.load();
  assert.equal(profile.data.avatarUrl, pending);
  assert.match(profile.data.avatarNote, /审核中/);
  h.cloudProfile = { nickname: '泡棉玩家', avatarUrl: 'cloud://env-1.bucket/community-avatars/old.jpg', avatarStatus: 'rejected', pendingAvatarUrl: pending, isAdmin: false };
  await profile.load();
  assert.equal(profile.data.avatarUrl, 'cloud://env-1.bucket/community-avatars/old.jpg');
  assert.match(profile.data.avatarNote, /未通过/);
  profile.chooseAvatar({ detail: { avatarUrl: 'temp://new.jpg' } });
  assert.equal(profile.data.avatarNote, '');
});

test('资料页单改昵称时保留打开表单后到达的头像审核结果', async () => {
  const h = harness();
  const approved = 'cloud://env-1.bucket/community-avatars/old.jpg';
  h.cloudProfile = { nickname: '泡棉玩家', avatarUrl: approved, pendingAvatarUrl: 'cloud://env-1.bucket/community-avatars/new.jpg', avatarStatus: 'pending' };
  const profile = page('community-profile');
  await profile.load();
  h.cloudProfile = { ...h.cloudProfile, pendingAvatarUrl: '', avatarStatus: 'rejected' };
  profile.input({ detail: { value: '新的昵称' } });
  await profile.save();
  assert.equal(profile.data.nickname, '新的昵称');
  assert.equal(profile.data.avatarUrl, approved);
  assert.match(profile.data.avatarNote, /未通过/);
});

test('论坛支持昵称头像、我的主题、本人删除和管理员处理举报', async () => {
  const h = harness();
  const profile = page('community-profile');
  await profile.load();
  profile.input({ detail: { value: '泡棉玩家' } });
  profile.chooseAvatar({ detail: { avatarUrl: 'temp://avatar.jpg' } });
  await profile.save();
  assert.deepEqual(h.cloudProfile, { nickname: '泡棉玩家', avatarUrl: 'cloud://community-avatar.jpg', isAdmin: true });

  const forum = page('forum');
  await forum.load();
  forum.input(event('title', '我的独立论坛主题'));
  forum.input(event('text', '这里不会写入型号评分。'));
  await forum.publish();
  forum.selectSection(dataset({ section: 'mine' }));
  assert.equal(forum.data.posts.length, 1);
  assert.equal(forum.data.posts[0].authorName, '泡棉玩家');

  const topic = forum.data.posts[0];
  const thread = page('forum-thread', { id: topic.id });
  await thread.load();
  thread.input({ detail: { value: '稍后删除的回复' } });
  await thread.reply();
  await h.app.community.remove({ id: thread.data.replies[0].id, targetType: 'reply' });
  await thread.load();
  assert.equal(thread.data.replies.length, 0);
  assert.equal(thread.data.post.replyCount, 0);

  h.cloudForum.unshift({ id: 'other-topic', category: 'discussion', title: '待审核主题', text: '需要管理员判断的内容', date: new Date().toISOString(), mine: false, replyCount: 0, authorName: '其他玩家', avatarUrl: '' });
  await h.app.community.report({ id: 'other-topic', targetType: 'post', reason: '内容不当' });
  const admin = page('community-admin');
  await admin.load();
  assert.equal(admin.data.reports.length, 1);
  admin.decide(dataset({ id: admin.data.reports[0].id, decision: 'remove' }));
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(admin.data.reports.length, 0);
  assert.equal(h.cloudForum.some(item => item.id === 'other-topic'), false);
});

test('查找页只给少量匹配预览，并默认排除 XSHOT Hyper Gel', () => {
  const h=harness();const p=page('directory',{brand:'nerf',q:'SEVEN'});
  assert.equal(p.data.count,1);assert.equal(p.data.preview[0].name,'PHARAOH');
  assert.ok(p.data.preview.length<=8);assert.equal('statusLabel' in p.data.preview[0],false);
  p.open(dataset({id:p.data.preview[0].id}));assert.match(h.navigation,/pages\/detail\/detail\?id=/);
  p.switchBrand(dataset({brand:'dart-zone'}));assert.equal(p.data.count,102);assert.equal(p.data.preview.length,0);
  p.switchBrand(dataset({brand:'xshot'}));assert.equal(p.data.count,64);
  assert.equal(p.data.preview.length,0);
});

test('XSHOT 按主系列归组，并把主题系列放到子系列层', () => {
  harness(); const p = page('catalog', { brand: 'xshot' }); p.onShow();
  p.sort(dataset({ sort: 'series' }));
  while (p.data.hasMore) p.more();
  const labels = p.data.groups.map(group => group.label);
  assert.ok(labels.includes('Excel'));
  assert.ok(labels.includes('Chaos'));
  assert.ok(labels.includes('Insanity'));
  assert.ok(labels.includes('Pro Series'));
  assert.ok(labels.includes('Bug Attack'));
  assert.ok(labels.includes('Dino Attack'));
  const excel = p.data.groups.find(group => group.label === 'Excel');
  assert.ok(excel.count > 10);
  assert.match(excel.subgroups.map(group => group.label).join(' '), /Zombie|Ninja|Royale/);
});

test('精确年份可选 2026，并同步到品牌图鉴和目录', () => {
  const h=harness();
  const filters=page('filters',{brand:'nerf'});
  const index=filters.data.yearOptions.indexOf('2026');
  assert.ok(index>0);
  filters.releaseYear({detail:{value:String(index)}});
  const expected=models.filter(entry=>entry.brandId==='nerf'&&entry.releaseYear===2026).length;
  assert.equal(filters.data.count,expected);
  filters.apply();
  assert.equal(h.app.filtersByBrand.nerf.releaseYear,'2026');
  const catalogPage=page('catalog',{brand:'nerf'});catalogPage.onShow();assert.equal(catalogPage.data.resultCount,expected);
  const directory=page('directory',{brand:'nerf'});const yearIndex=directory.data.yearOptions.indexOf('2026');directory.year({detail:{value:String(yearIndex)}});
  assert.equal(directory.data.count,expected);assert.ok(directory.data.preview.every(entry=>entry.yearLabel==='2026 年'));
});

test('详情页切换标签及展开参数保留未保存的收藏和体验草稿', () => {
  harness();const p=detail();
  p.setData({note:'未保存备注',quantity:'3',reviewText:'未保存体验',replyText:'未保存补充',score:6,photos:['saved://draft']});
  p.selectTab(dataset({tab:'collection'}));p.selectTab(dataset({tab:'experience'}));
  p.toggleSection(dataset({section:'specsExpanded'}));p.selectTab(dataset({tab:'info'}));
  assert.equal(p.data.note,'未保存备注');assert.equal(p.data.quantity,'3');
  assert.equal(p.data.reviewText,'未保存体验');assert.equal(p.data.replyText,'未保存补充');
  assert.equal(p.data.score,6);assert.deepEqual(p.data.photos,['saved://draft']);
});

test('详情页支持多图切换和整组预览，卡片不再显示结构占位文案', () => {
  const h=harness();
  const multi=models.find(entry=>entry.id==='nerf-dir-3-in-1-spider-cycle-88378');
  const p=page('detail',{id:multi.id});
  assert.ok(p.data.gallery.length>1);
  assert.equal(p.data.activeImage.src,p.data.gallery[0].src);
  p.selectImage(dataset({index:1}));
  assert.equal(p.data.activeImage.src,p.data.gallery[1].src);
  p.previewGallery();
  assert.equal(h.preview.urls.length,p.data.gallery.length);
  assert.equal(h.preview.current,p.data.gallery[1].src);
  const catalogPage=page('catalog',{brand:'nerf'});catalogPage.onShow();
  const cards=catalogPage.data.groups.flatMap(group=>group.subgroups.flatMap(subgroup=>subgroup.items));
  assert.ok(cards.every(card=>card.cover));
  assert.ok(cards.every(card=>!String(card.detailLabel).includes('结构待补')));
});

test('详情页不要求选择版本，版本与地区资料留在详细参数中', () => {
  harness();
  const regenerator = models.find(entry => entry.id === 'xshot-xshot-regenerator');
  const view = page('detail', { id: regenerator.id, variant: regenerator.variants[0].id });
  assert.equal(view.data.selectedVariant.versionKindLabel, '首发版本');
  assert.equal(view.data.selectedVariant.year, 2017);
  assert.equal(view.data.selectedVariant.regionLabel, '发行市场待核');
  assert.equal(view.data.selectedVariant.triggerLabel, '');
  assert.equal(view.data.variantNotes.length, 3);
  assert.equal(view.data.variantNotes[1].type, '联名换装');
  assert.equal(view.data.variantNotes[1].year, 2019);
  assert.match(view.data.variantNotes[1].note, /发行市场仍待核/);
});

test('全部型号都有资料对象，已抓取参数覆盖三个品牌而非只覆盖准星', () => {
  const mainModels = models.filter(entry => entry.projectileKind !== 'gel');
  const details = mainModels.map(entry => ({ model: entry, detail: getProductDetails(entry) }));
  assert.equal(detailCount, models.length);
  assert.ok(details.every(entry => entry.detail.facts.length > 0));
  assert.ok(details.filter(entry => !entry.detail.missingDetailCopy).length >= 868);
  assert.equal(details.filter(entry => entry.detail.missingDetailCopy).length, 29);

  const spider = getProductDetails(models.find(entry => entry.id === 'nerf-dir-3-in-1-spider-cycle-88378'));
  assert.ok(spider.facts.some(fact => fact.title === '容量' && fact.value === '1'));
  assert.ok(spider.facts.some(fact => fact.value === '直拉上膛'));

  const destroyer = getProductDetails(models.find(entry => entry.id === 'dart-zone-ptt-destroyer-xl'));
  assert.ok(destroyer.facts.some(fact => fact.value === '栓动上膛'));
  assert.ok(destroyer.facts.some(fact => fact.title === '随附' && /枪托/.test(fact.value)));

  const regenerator = getProductDetails(models.find(entry => entry.id === 'xshot-xshot-regenerator'));
  assert.ok(regenerator.facts.some(fact => fact.value === '泵动上膛'));
  assert.ok(regenerator.facts.some(fact => fact.title === '容量' && /10/.test(fact.value)));
});

test('准星显示已核实参数，并移除版本选择、价格与来源维护文案', () => {
  harness();
  const pinpoint = page('detail', { id: 'nerf-dir-pinpoint-91668' });
  assert.match(pinpoint.data.overview, /栓动/);
  assert.ok(pinpoint.data.detailFacts.some(fact => fact.value === '10 发可拆卸弹匣'));
  assert.match(pinpoint.data.variantNotes[0].productCode, /F8621.*F8622/);
  const markup = fs.readFileSync(require.resolve('../miniprogram/pages/detail/detail.wxml'), 'utf8');
  assert.doesNotMatch(markup, /版本与配色|价格动态|资料与图片来源|公共玩家评分和多人评论尚未接入|仅存本机/);
});

test('App 使用真实目录和本地 store，空存储启动不写入模拟数据', () => {
  const h = harness();
  assert.ok(h.app.store);
  assert.equal(h.app.storageError, '');
  assert.equal(h.writes, 0);
  assert.deepEqual(h.app.store.snapshot().items, []);
  const view = detail();
  assert.equal(view.data.selectedVariant.id, variant.id);
  assert.equal(view.data.canWrite, true);
  assert.equal(h.title, model.name);
});

test('App 遇到已存坏数据仅展示错误，不覆盖原存储', () => {
  const raw = { unexpected: 'keep me' };
  const h = harness(raw);
  assert.equal(h.app.store, null);
  assert.match(h.app.storageError, /原数据已保留/);
  assert.deepEqual(h.storage.get(STORAGE_KEY), raw);
  assert.equal(h.writes, 0);
  const view = detail();
  assert.equal(view.data.canWrite, false);
  assert.ok(view.data.storageError);
});

test('详情收藏直接归入基础型号，不再要求用户确认版本', () => {
  const h = harness();
  const view = detail({ variant: undefined });
  assert.equal(view.data.selectedVariant.id, variant.id);
  view.input(event('quantity', '2'));
  view.input(event('note', '灰扳机实物，包装待核'));
  view.saveItem();
  const id = view.data.itemId;
  assert.ok(id);
  assert.equal(h.app.store.stats().unknownCount, 0);
  assert.equal(h.app.store.stats().variantCount, 1);
  assert.equal(h.app.store.stats().itemCount, 2);
  h.app.onLaunch();
  assert.equal(h.app.store.snapshot().items[0].note, '灰扳机实物，包装待核');
  assert.equal(h.app.store.snapshot().items[0].variantId, variant.id);
});

test('详情公开首评与追评保留本地历史，保存成功才清空输入', async () => {
  const h = harness();
  const view = detail();
  view.score({ detail: { value: 9 } });
  view.input(event('reviewText', '首日体验'));
  await view.saveReview();
  view.score({ detail: { value: 6 } });
  view.input(event('reviewText', '长期体验'));
  await view.saveReview();
  const record = h.app.store.snapshot().reviews[0];
  assert.equal(record.currentScore, 6);
  assert.equal(record.text, '长期体验');
  assert.deepEqual(record.history.map(entry => entry.score), [9, 6]);
  assert.equal(view.data.reviewText, '');
  assert.equal(view.data.review.history.length, 2);
  assert.equal(view.data.publicCount, 1);
  assert.equal(view.data.publicComments[0].text, '长期体验');
});

test('想收切换不能重置未保存的评语、分数或补充留言', () => {
  const h = harness();
  const view = detail();
  view.input(event('reviewText', '尚未提交的体验'));
  view.input(event('replyText', '尚未提交的补充'));
  view.score({ detail: { value: 7 } });
  view.toggleWanted();
  assert.equal(h.app.store.snapshot().wanted.includes(variant.id), true);
  assert.equal(view.data.reviewText, '尚未提交的体验');
  assert.equal(view.data.replyText, '尚未提交的补充');
  assert.equal(view.data.score, 7);
});

test('发布评分会自动收藏基础型号，并公开给其他玩家', async () => {
  const h = harness();
  const view = detail();
  view.input(event('reviewText', '适合靶射'));
  view.score({ detail: { value: 9 } });
  await view.saveReview();
  assert.equal(h.app.store.snapshot().items[0].modelId, model.id);
  assert.equal(h.app.store.snapshot().items[0].variantId, variant.id);
  assert.equal(h.cloudReviews.get(model.id).text, '适合靶射');
  assert.equal(view.data.publicAverage, 9);
});

test('保存追评不能清空收藏页尚未提交的内容', async () => {
  const h = harness();
  h.app.store.saveReview({ modelId: model.id, variantId: variant.id, score: 9, text: '首评' });
  const view = detail();
  view.input(event('reviewText', '追评已完成'));
  view.input(event('replyText', '另一栏留言尚未写完'));
  view.score({ detail: { value: 6 } });
  await view.saveReview();
  assert.equal(h.app.store.snapshot().reviews[0].currentScore, 6);
  assert.equal(view.data.reviewText, '');
  assert.equal(view.data.replyText, '另一栏留言尚未写完');
});

test('本地存储失败保留收藏和评语输入，且不显示保存成功', () => {
  const h = harness();
  const view = detail();
  view.input(event('note', '我的备注'));
  view.input(event('reviewText', '我的体验'));
  h.failWrites = true;
  view.saveItem();
  assert.equal(view.data.itemId, null);
  assert.equal(view.data.note, '我的备注');
  assert.ok(view.data.error);
  view.saveReview();
  assert.equal(view.data.reviewText, '我的体验');
  assert.equal(h.app.store.snapshot().reviews.length, 0);
  assert.equal(h.toasts.length, 0);
});

test('收藏集日期下限按设备本地日期计算，跨午夜返回时刷新', () => {
  harness();
  const NativeDate = Date, previous = process.env.TZ;
  let now = '2026-01-01T00:45:00Z';
  try {
    global.Date = class extends NativeDate {
      constructor(...args) { super(...(args.length ? args : [now])); }
    };
    process.env.TZ = 'America/New_York';
    const view = page('collection-set');
    assert.equal(view.data.today, '2025-12-31');
    now = '2026-01-01T05:05:00Z';
    view.onShow();
    assert.equal(view.data.today, '2026-01-01');
    process.env.TZ = 'Asia/Shanghai';
    now = '2025-12-31T17:30:00Z';
    assert.equal(page('collection-set').data.today, '2026-01-01');
  } finally {
    global.Date = NativeDate;
    if (previous === undefined) delete process.env.TZ;
    else process.env.TZ = previous;
  }
});

test('压缩失败或返回原路径时只允许保存不超过 5 MB 的原图', async () => {
  for (const compress of [o => o.fail({ errMsg: 'compressImage:fail' }), o => o.success({ tempFilePath: o.src }), undefined]) {
    const h = harness();
    h.wx.compressImage = compress;
    h.mediaFiles[0].size = 18 * 1024 * 1024;
    const view = detail();
    await view.addPhoto();
    assert.match(view.data.error, /压缩.*5 MB/);
    assert.equal(h.saveCount, 0);
    h.mediaFiles[0].size = 5 * 1024 * 1024;
    await view.addPhoto();
    assert.deepEqual(h.savedTempPaths, [h.mediaFiles[0].tempFilePath]);
    assert.equal(view.data.error, '');
  }
});

test('按实际压缩文件大小把关，空间不足、授权拒绝和取消选择分别处理', async () => {
  const h = harness(), view = detail();
  h.mediaFiles[0].size = 18 * 1024 * 1024;
  let compressedSize = 6 * 1024 * 1024;
  h.fs.stat = options => {
    assert.match(options.path, /^compressed:/);
    options.success({ stats: { size: compressedSize } });
  };
  await view.addPhoto();
  assert.match(view.data.error, /5 MB/);
  assert.equal(h.saveCount, 0);
  compressedSize = 4000;
  h.fs.saveFile = o => o.fail({ errMsg: 'saveFile:fail the maximum size of the file storage limit is exceeded' });
  await view.addPhoto();
  assert.match(view.data.error, /空间不足/);
  assert.doesNotMatch(view.data.error, /授权/);
  h.wx.chooseMedia = o => o.fail({ errMsg: 'chooseMedia:fail cancel' });
  await view.addPhoto();
  assert.equal(view.data.error, '');
  h.wx.requirePrivacyAuthorize = o => o.fail({ errMsg: 'requirePrivacyAuthorize:fail privacy permission is not authorized' });
  await view.addPhoto();
  assert.match(view.data.error, /授权/);
  assert.equal(view.data.photoBusy, false);
  assert.deepEqual(view.data.photos, []);
});

test('照片先转为持久路径，保存收藏后退出不删除仍引用的文件', async () => {
  const h = harness();
  const view = detail();
  await view.addPhoto();
  assert.equal(h.privacyCalls, 1);
  assert.deepEqual(view.data.photos, ['saved://photo-1.jpg']);
  assert.deepEqual(h.compressions, [{ src: 'temp://one.jpg', quality: 70 }]);
  assert.deepEqual(h.savedTempPaths, ['compressed://1.jpg']);
  assert.equal(h.chooseOptions.mediaType[0], 'image');
  view.saveItem();
  unload(view);
  assert.deepEqual(h.app.store.snapshot().items[0].photos, ['saved://photo-1.jpg']);
  assert.deepEqual(h.unlinked, []);
});

test('本机封面随收藏保存，可改选、取消和预览，分享始终用公共图', async () => {
  const h = harness();
  const view = detail();
  const publicImage = view.data.activeImage.src;
  const share = [view.onShareAppMessage(), view.onShareTimeline()];
  await view.addPhoto();
  await view.addPhoto();
  view.saveItem();
  const [first, second] = view.data.photos;
  view.toggleCover(dataset({ index: 0 }));
  assert.ok(h.leaveMessage);
  assert.equal(view.data.activeImage.src, publicImage);
  assert.equal(h.app.store.snapshot().items[0].coverPhoto, undefined);
  view.toggleCover(dataset({ index: 1 }));
  h.failWrites = true;
  view.saveItem();
  assert.equal(view.data.coverPhoto, second);
  assert.equal(view.data.activeImage.src, publicImage);
  assert.ok(view.data.error);
  h.failWrites = false;
  view.saveItem();
  assert.equal(h.leaveMessage, '');
  assert.equal(view.data.activeImage.src, second);
  assert.equal(view.data.gallery[1].src, publicImage);
  assert.deepEqual([view.onShareAppMessage(), view.onShareTimeline()], share);
  const reopened = detail();
  assert.equal(reopened.data.coverPhoto, second);
  reopened.previewGallery();
  assert.equal(h.preview.current, second);
  reopened.toggleCover(dataset({ index: 0 }));
  reopened.saveItem();
  assert.equal(reopened.data.activeImage.src, first);
  reopened.toggleCover(dataset({ index: 0 }));
  reopened.saveItem();
  assert.equal(reopened.data.activeImage.src, publicImage);
  assert.equal(h.app.store.snapshot().items[0].coverPhoto, undefined);
  assert.deepEqual(h.unlinked, []);
  const markup = fs.readFileSync(require.resolve('../miniprogram/pages/detail/detail.wxml'), 'utf8');
  assert.match(markup, /bindtap="toggleCover"/);
});

test('同型号共用本机封面，编辑其他记录不抢占，移除封面照片须保存才生效', () => {
  const h = harness();
  const publicImage = detail().data.activeImage.src;
  const src = 'saved://first.jpg';
  const first = saveItem(h, { photos: [src], coverPhoto: src });
  const second = saveItem(h, { photos: ['saved://second.jpg'] });
  const other = detail({ item: second.id });
  assert.equal(other.data.activeImage.src, src);
  assert.equal(other.data.coverPhoto, '');
  other.input(event('note', '第二条'));
  other.saveItem();
  assert.equal(h.app.store.snapshot().items[0].coverPhoto, src);
  const view = detail({ item: first.id });
  view.removePhoto(dataset({ index: 0 }));
  assert.equal(view.data.coverPhoto, '');
  assert.equal(view.data.activeImage.src, src);
  assert.equal(h.app.store.snapshot().items[0].coverPhoto, src);
  view.saveItem();
  assert.equal(view.data.activeImage.src, publicImage);
  assert.equal(h.app.store.snapshot().items[0].coverPhoto, undefined);
  assert.deepEqual(h.unlinked, [src]);
});

test('本机封面失效回退公共图，重试和更换封面不再加载已拦截的灰图', () => {
  const h = harness();
  const src = 'saved://missing.jpg';
  const fallback = detail().data.activeImage.src;
  saveItem(h, { photos: [src], coverPhoto: src });
  const view = detail();
  assert.equal(view.data.activeImage.src, src);
  view.galleryError(dataset({ src }));
  assert.equal(view.data.activeImage.src, fallback);
  const id = 'nerf-dir-3-in-1-spider-cycle-88378';
  h.app.store.saveItem({ modelId: id, variantId: null, quantity: 1, photos: [src] });
  const blocked = page('detail', { id });
  blocked.imageLoaded({ ...dataset({ src: blocked.data.activeImage.src }), detail: { width: 300, height: 171 } });
  assert.equal(blocked.data.gallery.length, 0);
  blocked.toggleCover(dataset({ index: 0 }));
  blocked.saveItem();
  assert.deepEqual(blocked.data.gallery.map(image => image.src), [src]);
  blocked.galleryError(dataset({ src }));
  assert.equal(blocked.data.activeImage, null);
  assert.equal(blocked.data.galleryFailed, false);
  blocked.retryGallery();
  assert.deepEqual(blocked.data.gallery, []);
});

test('新照片设为本机封面后放弃草稿，保留原封面并清理新文件', async () => {
  const h = harness();
  const src = 'saved://original.jpg';
  saveItem(h, { photos: [src], coverPhoto: src });
  const view = detail();
  await view.addPhoto();
  view.toggleCover(dataset({ index: 1 }));
  unload(view);
  assert.deepEqual(h.unlinked, [view.data.photos[1]]);
  assert.equal(detail().data.activeImage.src, src);
});

test('新增照片后不保存退出，只删除本次未引用照片', async () => {
  const h = harness();
  const item = saveItem(h, { photos: ['saved://old.jpg'] });
  h.files.add('saved://old.jpg');
  const view = detail({ item: item.id });
  await view.addPhoto();
  unload(view);
  assert.deepEqual(h.unlinked, ['saved://photo-1.jpg']);
  assert.deepEqual(h.app.store.snapshot().items[0].photos, ['saved://old.jpg']);
});

test('新增后移除的照片在保存收藏时应清理，不能丢失跟踪', async () => {
  const h = harness();
  const view = detail();
  await view.addPhoto();
  view.removePhoto(dataset({ index: 0 }));
  view.saveItem();
  assert.deepEqual(h.app.store.snapshot().items[0].photos, []);
  assert.deepEqual(h.unlinked, ['saved://photo-1.jpg']);
});

test('移除既有照片只在保存成功后清理，失败保留原件', () => {
  const h = harness();
  const item = saveItem(h, { photos: ['saved://old.jpg'] });
  h.files.add('saved://old.jpg');
  const view = detail({ item: item.id });
  view.removePhoto(dataset({ index: 0 }));
  assert.deepEqual(h.unlinked, []);
  h.failWrites = true;
  view.saveItem();
  assert.deepEqual(h.unlinked, []);
  assert.deepEqual(h.app.store.snapshot().items[0].photos, ['saved://old.jpg']);
  h.failWrites = false;
  view.saveItem();
  assert.deepEqual(h.unlinked, ['saved://old.jpg']);
});

test('仍被另一收藏引用的照片不能因当前编辑而删除', () => {
  const h = harness();
  const first = saveItem(h, { photos: ['saved://shared.jpg'] });
  saveItem(h, { photos: ['saved://shared.jpg'] });
  h.files.add('saved://shared.jpg');
  const view = detail({ item: first.id });
  view.removePhoto(dataset({ index: 0 }));
  view.saveItem();
  assert.deepEqual(h.unlinked, []);
});

test('选择照片尚未返回就退出页面：完成后清理新文件，不再 setData', async () => {
  const h = harness();
  let chosen;
  h.wx.chooseMedia = options => { chosen = options; };
  const view = detail();
  const pending = view.addPhoto();
  await Promise.resolve();
  assert.ok(chosen);
  unload(view);
  chosen.success({ tempFiles: [{ tempFilePath: 'temp://late.jpg', size: 100 }] });
  await pending;
  assert.deepEqual(h.unlinked, ['saved://photo-1.jpg']);
  assert.equal(view.writesAfterUnload, 0);
});

test('照片批处理中途失败会回收已保存文件，不留下半组照片', async () => {
  const h = harness();
  h.mediaFiles = [{ tempFilePath: 'temp://ok.jpg', size: 100 }, { tempFilePath: 'temp://large.jpg', size: 21 * 1024 * 1024 }];
  const view = detail();
  await view.addPhoto();
  assert.deepEqual(view.data.photos, []);
  assert.equal(view.data.photoBusy, false);
  assert.deepEqual(h.unlinked, ['saved://photo-1.jpg']);
  assert.match(view.data.error, /20 MB/);
});

test('删除收藏先确认保存成功，再删除已无引用的实物照片', () => {
  const h = harness();
  const item = saveItem(h, { photos: ['saved://delete.jpg'] });
  h.files.add('saved://delete.jpg');
  const view = page('collection');
  view.onShow();
  h.modalConfirm = false;
  view.remove(dataset({ id: item.id }));
  assert.equal(h.app.store.snapshot().items.length, 1);
  assert.deepEqual(h.unlinked, []);
  h.modalConfirm = true;
  h.failWrites = true;
  view.remove(dataset({ id: item.id }));
  assert.equal(h.app.store.snapshot().items.length, 1);
  assert.deepEqual(h.unlinked, []);
  h.failWrites = false;
  view.remove(dataset({ id: item.id }));
  assert.equal(h.app.store.snapshot().items.length, 0);
  assert.deepEqual(h.unlinked, ['saved://delete.jpg']);
});

test('照片清理工具保留其他记录引用，预览事件使用实际值', () => {
  const h = harness();
  saveItem(h, { photos: ['saved://keep.jpg'] });
  photoTools.removeUnreferenced(['saved://keep.jpg', 'saved://drop.jpg'], h.app.store.snapshot());
  assert.deepEqual(h.unlinked, ['saved://drop.jpg']);
  const view = detail();
  view.setData({ photos: ['saved://keep.jpg'] });
  view.preview(dataset({ path: 'saved://keep.jpg' }));
  assert.equal(h.preview.current, 'saved://keep.jpg');
  ui.openModel(dataset({ id: model.id }));
  assert.equal(h.navigation, '/pages/detail/detail?id=' + encodeURIComponent(model.id));
});

test('其他页工具卡在真机窄屏使用稳定的横向弹性布局', () => {
  const styles = fs.readFileSync(require.resolve('../miniprogram/pages/more/more.wxss'), 'utf8');
  assert.match(styles, /\.tool-card\s*\{[\s\S]*?display:\s*flex;/);
  assert.doesNotMatch(styles, /\.tool-card\s*\{[\s\S]*?display:\s*grid;/);
  assert.match(styles, /\.tool-copy\s*\{[\s\S]*?flex:\s*1 1 auto;[\s\S]*?min-width:\s*0;/);
  assert.match(styles, /\.tool-side\s*\{[\s\S]*?flex:\s*0 0 auto;/);
});

test('评分后保存第二条实物不会覆盖同型号的第一条收藏或清理其照片', async () => {
  const h = harness();
  const first = saveItem(h, { note: '第一条', photos: ['saved://first'] });
  const second = saveItem(h, { note: '第二条', photos: ['saved://second'] });
  const view = detail({ item: second.id });
  view.input(event('reviewText', '使用体验'));
  await view.saveReview();
  view.input(event('note', '第二条已更新'));
  view.saveItem();
  const [a, b] = h.app.store.snapshot().items;
  assert.deepEqual(a, first);
  assert.equal(b.id, second.id);
  assert.equal(b.note, '第二条已更新');
  assert.deepEqual(h.unlinked, []);
});

test('系列展开按钮绑定实际传给模板的可见数量', () => {
  harness();
  const view = page('catalog', { brand: 'nerf' });
  view.onShow();
  view.sort(dataset({ sort: 'series' }));
  const group = view.data.groups.find(row => row.count > row.visibleCount);
  assert.ok(group);
  const markup = fs.readFileSync(require.resolve('../miniprogram/pages/catalog/catalog.wxml'), 'utf8');
  assert.match(markup, /!focused && group\.count > group\.visibleCount/);
  view.series(dataset({ series: group.key }));
  assert.equal(view.data.resultCount, group.count);
});

function openCatalogDetail(h, list, id) {
  list.open(dataset({ id }));
  return page('detail', Object.fromEntries(new URL(h.navigation, 'https://example.invalid').searchParams));
}

test('图鉴灰扳机筛选：想收、新增与编辑均命中灰扳机，不覆盖橙扳机', () => {
  const h = harness();
  const list = page('catalog', { brand: 'nerf' });
  const filters = page('filters', { brand: 'nerf' });
  filters.choose(dataset({ key: 'trigger', value: 'grey' }));
  filters.apply();
  list.onShow();
  assert.deepEqual(list.currentMatched.map(model => model.id), ['retaliator']);
  const first = openCatalogDetail(h, list, 'retaliator');
  assert.equal(first.data.selectedVariant.id, 'retaliator-au');
  first.toggleWanted();
  assert.deepEqual(h.app.store.snapshot().wanted, ['retaliator-au']);
  h.app.store.saveItem({ modelId: 'retaliator', variantId: 'retaliator-us', quantity: 1, note: '橙' });
  const second = openCatalogDetail(h, list, 'retaliator');
  assert.equal(second.data.itemId, null);
  second.input(event('note', '灰'));
  second.saveItem();
  list.quick(dataset({ key: 'collection', value: 'owned' }));
  assert.equal(list.data.resultCount, 1);
  const edit = openCatalogDetail(h, list, 'retaliator');
  assert.equal(edit.data.note, '灰');
  edit.input(event('quantity', '2'));
  edit.saveItem();
  assert.deepEqual(h.app.store.snapshot().items.map(i => [i.variantId, i.note, i.quantity]),
    [['retaliator-us', '橙', 1], ['retaliator-au', '灰', 2]]);
  list.clear();
  assert.equal(openCatalogDetail(h, list, 'retaliator').data.note, '橙');
});

test('图鉴按地区、搜索词和想收定位匹配版本，多个结果时保留已拥有的匹配项', () => {
  const h = harness();
  h.app.store.saveItem({ modelId: 'retaliator', variantId: 'retaliator-us', quantity: 1 });
  h.app.store.saveItem({ modelId: 'retaliator', variantId: 'nerf-version-28568', quantity: 2 });
  h.app.store.toggleWanted('retaliator-au');
  const list = page('catalog', { brand: 'nerf' });
  list.quick(dataset({ key: 'region', value: 'AU' }));
  assert.equal(openCatalogDetail(h, list, 'retaliator').data.selectedVariant.id, 'nerf-version-28568');
  list.updateQuery('98696');
  assert.equal(openCatalogDetail(h, list, 'retaliator').data.selectedVariant.id, 'nerf-version-28568');
  list.updateQuery('灰扳机');
  assert.equal(openCatalogDetail(h, list, 'retaliator').data.selectedVariant.id, 'retaliator-au');
  list.clear();
  list.quick(dataset({ key: 'collection', value: 'wanted' }));
  assert.equal(openCatalogDetail(h, list, 'retaliator').data.wanted, true);
});

test('从想收的版本进入详情不会改动同型号的其他版本', () => {
  const h = harness();
  const multi = models.find(model => model.variants.length > 1);
  const [owned, wanted] = multi.variants;
  h.app.store.saveItem({ modelId: multi.id, variantId: owned.id, quantity: 1 });
  h.app.store.toggleWanted(wanted.id);
  const view = page('detail', { id: multi.id, variant: wanted.id });
  assert.equal(view.data.selectedVariant.id, wanted.id);
  assert.equal(view.data.itemId, null);
  view.toggleWanted();
  assert.deepEqual(h.app.store.snapshot().wanted, []);
  view.saveItem();
  assert.deepEqual(h.app.store.snapshot().items.map(item => item.variantId), [owned.id, wanted.id]);
});

test('编辑旧收藏的备注保留未知版本', () => {
  const h = harness();
  const old = saveItem(h, { variantId: null });
  const view = detail({ item: old.id, variant: undefined });
  view.input(event('note', '更新备注'));
  view.saveItem();
  assert.equal(h.app.store.snapshot().items[0].variantId, null);
  assert.equal(h.app.store.stats().variantCount, 0);
});

test('公开发布失败保留草稿，云端成功而本机失败时只重试本机保存', async () => {
  const h = harness();
  const view = detail();
  let attempts = 0;
  h.app.publicReviews.save = async () => {
    if (++attempts === 1) throw new Error('网络错误');
    return { available: true, count: 1, average: 5, comments: [] };
  };
  view.score({ detail: { value: 5 } });
  view.input(event('reviewText', '保留草稿'));
  await view.saveReview();
  assert.equal(view.data.reviewText, '保留草稿');
  assert.deepEqual(h.app.store.snapshot().items, []);
  assert.deepEqual(h.app.store.snapshot().reviews, []);
  h.failWrites = true;
  await view.saveReview();
  assert.match(view.data.error, /已公开.*本机/);
  assert.equal(view.data.reviewText, '保留草稿');
  h.failWrites = false;
  await view.saveReview();
  assert.equal(attempts, 2);
  assert.equal(view.data.reviewText, '');
  assert.equal(h.app.store.snapshot().reviews[0].history.length, 1);
});

test('回复超时重试沿用请求标识，新回复使用新标识', async () => {
  const h = harness();
  const thread = page('forum-thread', { id: 'topic' });
  const ids = [];
  h.app.community.reply = async data => {
    ids.push(data.requestId);
    if (ids.length === 1) throw new Error('网络错误');
    return { post: {id:'topic'}, replies: [] };
  };
  thread.input({ detail: {value:'你好'} });
  await thread.reply();
  assert.equal(thread.data.replyText, '你好');
  await thread.reply();
  thread.input({ detail: {value:'你好'} });
  await thread.reply();
  assert.ok(ids[0]);
  assert.equal(ids[1], ids[0]);
  assert.notEqual(ids[2], ids[0]);
});

test('图鉴明确标注本人版本评分，详情举报传递评价 ID', async () => {
  const h = harness();
  const markup = fs.readFileSync(require.resolve('../miniprogram/pages/catalog/catalog.wxml'), 'utf8');
  assert.match(markup, /我的均分.*个版本/);
  const view = detail();
  let target;
  h.app.publicReviews.report = async input => { target = input.id; };
  view.reportReview(dataset({id:'public-comment'}));
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(target, 'public-comment');
  assert.equal(h.toasts.at(-1).title, '已提交举报');
});

test('论坛页面将范围和游标传给服务，并在当前页拼接较早的主题与回复', async () => {
  const h = harness();
  const forum = page('forum');
  const calls = [];
  h.app.community.list = async ({scope, cursor}) => {
    calls.push([scope, cursor]);
    return { posts: [{id: cursor ? 'old' : 'new', mine: scope === 'mine'}], nextCursor: cursor ? null : {id:'new',time:42} };
  };
  await forum.load();
  await forum.loadMore();
  assert.deepEqual(forum.data.posts.map(row=>row.id), ['new','old']);
  await forum.selectSection(dataset({section:'mine'}));
  assert.deepEqual(calls, [['all',null],['all',{id:'new',time:42}],['mine',null]]);
  const thread = page('forum-thread', {id:'topic'});
  h.app.community.thread = async ({cursor}) => ({
    post:{id:'topic'}, replies:[{id:cursor?'older':'latest'}], nextCursor:cursor?null:{id:'latest',time:42}
  });
  await thread.load();
  await thread.olderReplies();
  assert.deepEqual(thread.data.replies.map(row=>row.id), ['older','latest']);
  assert.equal(thread.data.nextCursor,null);
});

test('详情页先用图鉴里已缓存的 320 封面占位，640 大图加载后替换', () => {
  harness();
  const covers = require('../miniprogram/data/image-covers');
  const id = 'nerf-dir-perses-mxix-5000-64699';
  const detail = page('detail', { id });
  const gallery = detail.data.gallery;
  assert.equal(gallery[0].thumbSrc, covers[id].src, '第一张缩略图与图鉴封面是同一地址，可直接用手机缓存');
  assert.ok(gallery.filter(image => image.src.includes('static.wikia.nocookie.net')).every(image => image.thumbSrc.includes('scale-to-width-down/320')));
  assert.deepEqual([detail.data.imageLoading, detail.data.coverPreviewReady], [true, false]);
  detail.coverPreviewLoaded({ currentTarget: { dataset: { src: gallery[1].thumbSrc } } });
  assert.equal(detail.data.coverPreviewReady, false, '其他图片的迟到事件不影响当前占位');
  detail.coverPreviewLoaded({ currentTarget: { dataset: { src: gallery[0].thumbSrc } } });
  assert.equal(detail.data.coverPreviewReady, true);
  detail.imageLoaded({ currentTarget: { dataset: { src: gallery[0].src } } });
  assert.equal(detail.data.imageLoading, false);
  detail.selectImage({ currentTarget: { dataset: { index: 2 } } });
  assert.deepEqual([detail.data.imageLoading, detail.data.coverPreviewReady], [true, false], '切换图片后重新等待占位');
  detail.galleryError({ currentTarget: { dataset: { src: gallery[2].src } } });
  assert.equal(detail.data.coverPreviewReady, false);
  detail.retryGallery();
  assert.equal(detail.data.coverPreviewReady, false);
  const wxml = fs.readFileSync(require.resolve('../miniprogram/pages/detail/detail.wxml'), 'utf8');
  assert.ok(wxml.includes('class="cover-preview" src="{{activeImage.thumbSrc}}"'), '占位图使用 320 缩略图');
  assert.ok(wxml.includes('imageLoading && !coverPreviewReady'), '占位图到了就不再显示加载圈');
});

test('弹窗按钮不超过微信允许的 4 个字，收藏集确认后可以删除', () => {
  const pagesRoot = path.resolve(__dirname, '../miniprogram/pages');
  for (const name of fs.readdirSync(pagesRoot)) {
    const file = path.join(pagesRoot, name, name + '.js');
    if (!fs.existsSync(file)) continue;
    for (const match of fs.readFileSync(file, 'utf8').matchAll(/(?:confirmText|cancelText):\s*'([^']*)'/g)) assert.ok(match[1].length <= 4, name + '：' + match[1]);
  }
  const h = harness();
  const set = h.app.store.saveCollectionSet({ name: '目标', targetDate: '', modelIds: [model.id] });
  const view = page('collection-set', { id: set.id });
  view.removeSet();
  assert.deepEqual(h.app.store.snapshot().collectionSets, []);
  assert.equal(h.wentBack, true);
});

test('未保存的收藏备注和收藏集修改在返回前提醒，保存后不再提醒', () => {
  const h = harness();
  const view = detail();
  assert.ok(!h.leaveMessage);
  view.input(event('note', '草稿'));
  assert.match(h.leaveMessage, /还没有保存/);
  view.input(event('note', ''));
  assert.equal(h.leaveMessage, '');
  view.input(event('note', '草稿'));
  view.saveItem();
  assert.equal(h.leaveMessage, '');
  const set = page('collection-set');
  set.nameInput({ detail: { value: '目标' } });
  set.toggleModel(dataset({ id: model.id }));
  assert.match(h.leaveMessage, /还没有保存/);
  set.save();
  assert.equal(h.leaveMessage, '');
});

test('保存失败的原因显示在操作按钮旁，修改输入后消失', () => {
  harness();
  const view = detail({ tab: 'collection' });
  view.input(event('quantity', '0'));
  view.saveItem();
  assert.match(view.data.error, /正整数/);
  view.input(event('quantity', '1'));
  assert.equal(view.data.error, '');
  const markup = fs.readFileSync(require.resolve('../miniprogram/pages/detail/detail.wxml'), 'utf8');
  assert.match(markup, /class="detail-action-bar"><view wx:if="\{\{error\}\}"/);
  const setMarkup = fs.readFileSync(require.resolve('../miniprogram/pages/collection-set/collection-set.wxml'), 'utf8');
  assert.match(setMarkup, /class="error">\{\{error\}\}<\/view>\s*<button class="primary save-set"/);
});

test('筛选页只列出当前品牌有结果的选项，并显示正在使用的收藏状态', () => {
  const h = harness();
  const catalog = require('../miniprogram/core/multibrand-catalog');
  for (const brand of ['nerf', 'dart-zone', 'xshot']) {
    const view = page('filters', { brand });
    assert.ok(view.data.groups.length);
    view.data.groups.forEach(group => group.options.filter(option => option.value).forEach(option => {
      const filters = { [group.key]: group.key === 'features' ? [option.value] : option.value };
      assert.ok(catalog.filterBrandModels(models, brand, filters, '', { items: [], wanted: [] }).length, brand + ' ' + group.label + ' ' + option.label);
    }));
  }
  h.app.filtersByBrand = { nerf: { collection: 'owned' } };
  const view = page('filters', { brand: 'nerf' });
  assert.equal(view.data.filters.collection, 'owned');
  assert.equal(view.data.count, 0);
  view.choose(dataset({ key: 'collection', value: '' }));
  assert.equal(view.data.count, 731);
});

test('没有收藏时点已拥有说明尚未收藏，叠加条件时说明当前范围', () => {
  const h = harness();
  const view = page('catalog', { brand: 'nerf' });
  view.quick(dataset({ key: 'collection', value: 'owned' }));
  assert.equal(view.data.emptyState.title, '还没有收藏 NERF 型号');
  saveItem(h);
  view.updateQuery('没有这种型号');
  assert.match(view.data.emptyState.copy, /已拥有/);
  view.clear();
  assert.equal(view.data.emptyState, null);
});

test('搜索不要求输入连字符，收藏集与图鉴使用相同的分词规则', () => {
  harness();
  const names = (brand, query) => {
    const view = page('catalog', { brand });
    view.updateQuery(query);
    return view.data.resultCount;
  };
  assert.ok(names('nerf', 'longshot cs6') > 0);
  assert.ok(names('nerf', 'maverick rev6') > 0);
  assert.ok(names('nerf', 'elite 2.0') < 100, '小数点仍参与匹配');
  const set = page('collection-set');
  const search = value => { set.search({ detail: { value } }); return set.data.results.length; };
  assert.ok(search('rapid strike') > 0);
  assert.ok(search('longshot cs6') > 0);
});

test('换机按云端评价回填分值和文字，只改文字不改分，也不误报未保存', async () => {
  const h = harness();
  h.cloudReviews.set(model.id, { score: 2, text: '云端体验', mine: true });
  const view = detail();
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(view.data.score, 2);
  assert.equal(view.data.reviewText, '云端体验');
  view.toggleWanted();
  assert.ok(!h.leaveMessage);
  view.input(event('reviewText', '只改文字'));
  assert.ok(h.leaveMessage);
  await view.saveReview();
  assert.equal(h.cloudReviews.get(model.id).score, 2);
  assert.equal(h.cloudReviews.get(model.id).text, '只改文字');
  assert.ok(!h.leaveMessage);
});

test('公开评价迟到时逐项保留用户输入，不拿私人评分预填公开表单', async () => {
  const h = harness();
  h.app.store.saveReview({ modelId: model.id, variantId: variant.id, score: 1, text: '私密备注' });
  let finish;
  h.app.publicReviews.list = () => new Promise(resolve => { finish = resolve; });
  const view = detail();
  assert.equal(view.data.score, 8);
  assert.equal(view.data.reviewText, '');
  const result = { mine: { score: 2, text: '旧评价' }, comments: [] };
  view.input(event('reviewText', '新草稿'));
  finish(result);
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(view.data.score, 2);
  assert.equal(view.data.reviewText, '新草稿');
  const second = detail();
  second.score({ detail: { value: 5 } });
  finish(result);
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(second.data.score, 5);
  assert.equal(second.data.reviewText, '旧评价');
  const markup = fs.readFileSync(require.resolve('../miniprogram/pages/detail/detail.wxml'), 'utf8');
  assert.match(markup, /disabled="[^"]*publicState !== 'ready'[^"]*" bindtap="saveReview"/);
});

test('换页后旧删除或旧发布回包都不能覆盖新发布的评分', async () => {
  for (const operation of ['remove', 'save']) {
    const h = harness();
    const original = detail();
    original.input(event('reviewText', '第一条'));
    await original.saveReview();
    const service = h.app.publicReviews;
    const send = service[operation];
    let release;
    const wait = new Promise(resolve => { release = resolve; });
    service[operation] = async input => {
      const result = await send(input);
      await wait;
      return result;
    };
    if (operation === 'remove') original.removeReview();
    else {
      original.input(event('reviewText', '旧请求'));
      original.saveReview();
    }
    unload(original);
    service[operation] = send;
    const current = detail();
    await new Promise(resolve => setImmediate(resolve));
    current.input(event('reviewText', '新评价'));
    await current.saveReview();
    release();
    await new Promise(resolve => setImmediate(resolve));
    assert.equal(h.cloudReviews.get(model.id).text, '新评价');
    assert.equal(h.app.store.snapshot().reviews[0].text, '新评价');
    assert.equal(original.writesAfterUnload, 0);
  }
});

test('首次发布延迟返回时，重进详情保存收藏会复用刚自动创建的记录', async () => {
  const h = harness();
  const original = detail();
  const save = h.app.publicReviews.save;
  let release;
  h.app.publicReviews.save = input => new Promise(resolve => { release = () => resolve(save(input)); });
  original.input(event('reviewText', '首评'));
  const pending = original.saveReview();
  unload(original);
  const current = detail();
  current.input(event('note', '收藏备注'));
  release();
  await pending;
  const id = h.app.store.snapshot().items[0].id;
  current.saveItem();
  assert.deepEqual(h.app.store.snapshot().items.map(item => [item.id, item.note]), [[id, '收藏备注']]);
  assert.equal(original.writesAfterUnload, 0);
});

test('公司版复制备份只保留私人和旧版未标明来源的评分，排除新发布的体验全文和历史', async () => {
  const h = harness();
  h.app.store.saveReview({ modelId: model.id, variantId: variant.id, score: 2, text: '旧版私人记录' });
  const original = h.app.store.snapshot().reviews;
  const view = detail();
  for (const text of ['首条公开内容', '第二条公开内容']) {
    view.input(event('reviewText', text));
    await view.saveReview();
  }
  const other = detail({ id: 'retaliator', variant: 'retaliator-au' });
  other.input(event('reviewText', '其他型号公开内容'));
  await other.saveReview();
  page('about').exportData();
  assert.doesNotMatch(h.clipboard, /公开内容/);
  assert.deepEqual(JSON.parse(h.clipboard).data.reviews, original);
  assert.equal(h.app.store.snapshot().reviews.length, 2);
  const markup = fs.readFileSync(require.resolve('../miniprogram/pages/about/about.wxml'), 'utf8');
  assert.match(markup, /旧版.*评分.*历史/);
});

test('作者可以删除自己的公开评价，收藏记录保留，删除失败时不改动本机评分', async () => {
  const h = harness();
  const view = detail();
  view.score({ detail: { value: 6 } });
  view.input(event('reviewText', '体验'));
  await view.saveReview();
  assert.equal(h.leaveMessage, '');
  assert.equal(view.data.publicMine.score, 6);
  const settle = () => new Promise(resolve => setImmediate(resolve));
  const remove = h.app.publicReviews.remove;
  h.app.publicReviews.remove = async () => { throw new Error('评价删除失败，请稍后重试。'); };
  view.removeReview();
  await settle();
  assert.equal(view.data.error, '评价删除失败，请稍后重试。');
  assert.equal(h.app.store.snapshot().reviews.length, 1);
  h.app.publicReviews.remove = remove;
  view.removeReview();
  await settle();
  assert.equal(h.cloudReviews.size, 0);
  assert.equal(view.data.publicMine, null);
  assert.equal(view.data.removing, false);
  assert.deepEqual(h.app.store.snapshot().reviews, []);
  assert.equal(h.app.store.snapshot().items.length, 1);
  assert.equal(h.toasts.at(-1).title, '评价已删除');
});

test('旧版私人记录不提供撤下入口，发布后撤下仅移除该型号各版本的公开副本', async () => {
  const h = harness();
  const target = models.find(entry => entry.id === 'retaliator');
  const [first, second] = target.variants;
  const targetDetail = version => detail({ id: target.id, variant: version.id });
  const store = h.app.store;
  const privateRating = store.saveReview({ modelId: target.id, variantId: first.id, score: 2, text: '私人记录' });
  store.addReply(privateRating.id, '私人补充');
  store.saveReview({ modelId: target.id, variantId: first.id, score: 4 });
  const original = store.snapshot().reviews;
  const view = targetDetail(first);
  const settle = () => new Promise(resolve => setImmediate(resolve));
  await settle();
  assert.equal(view.data.publicMine, null);
  const remove = h.app.publicReviews.remove;
  let calls = 0;
  h.app.publicReviews.remove = input => { calls++; return remove(input); };
  view.removeReview();
  await settle();
  assert.equal(calls, 0);
  assert.deepEqual(store.snapshot().reviews, original);
  h.app.publicReviews.remove = remove;
  view.input(event('reviewText', '第一次公开评价'));
  await view.saveReview();
  const other = targetDetail(second);
  await settle();
  other.input(event('reviewText', '更新公开评价'));
  await other.saveReview();
  const unrelated = detail();
  unrelated.input(event('reviewText', '另一型号'));
  await unrelated.saveReview();
  h.app.onLaunch();
  const reopened = targetDetail(first);
  await settle();
  reopened.removeReview();
  await settle();
  assert.equal(h.cloudReviews.has(target.id), false);
  const records = h.app.store.snapshot().reviews;
  assert.deepEqual(records.filter(r => r.modelId === target.id), original);
  assert.equal(records.find(r => r.modelId === model.id).text, '另一型号');
});

test('删除评价后，迟到的旧列表不能恢复已删除的评价和评分统计', async () => {
  const h = harness();
  const view = detail();
  view.input(event('reviewText', '即将删除'));
  await view.saveReview();
  const old = await h.app.publicReviews.list(model.id);
  let finish;
  h.app.publicReviews.list = () => new Promise(resolve => { finish = resolve; });
  const pending = view.loadPublicReviews();
  view.removeReview();
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(h.cloudReviews.size, 0);
  assert.equal(view.data.removing, false);
  finish(old);
  await pending;
  assert.equal(view.data.publicMine, null);
  assert.equal(view.data.publicCount, 0);
  assert.equal(view.data.publicAverage, null);
  assert.deepEqual(view.data.publicComments, []);
  assert.equal(view.data.publicState, 'ready');
});

test('发布成功后，迟到的首次加载失败不能覆盖新评分', async () => {
  const h = harness();
  let fail;
  h.app.publicReviews.list = () => new Promise((resolve, reject) => { fail = reject; });
  const view = detail();
  view.input(event('reviewText', '首次发布'));
  await view.saveReview();
  fail(new Error('网络中断'));
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(view.data.publicState, 'ready');
  assert.equal(view.data.publicMine.text, '首次发布');
  assert.equal(view.data.publicCount, 1);
});

test('玩家评分加载失败可以原地重试', async () => {
  const h = harness();
  const list = h.app.publicReviews.list;
  h.app.publicReviews.list = async () => { throw new Error('网络中断'); };
  const view = detail();
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(view.data.publicState, 'error');
  h.app.publicReviews.list = list;
  await view.loadPublicReviews();
  assert.equal(view.data.publicState, 'ready');
  const markup = fs.readFileSync(require.resolve('../miniprogram/pages/detail/detail.wxml'), 'utf8');
  assert.match(markup, /bindtap="loadPublicReviews"/);
});

test('从帖子返回时刷新已翻开的每一页，切换范围后回到第一页', async () => {
  const h = harness();
  const forum = page('forum');
  const calls = [];
  h.app.community.list = async ({ scope, cursor }) => {
    calls.push(cursor);
    const index = cursor ? cursor.index : 0;
    return { available: true, posts: [{ id: 'post-' + index, mine: true }], nextCursor: index < 3 ? { index: index + 1 } : null };
  };
  await forum.load();
  await forum.loadMore();
  await forum.loadMore();
  calls.length = 0;
  await forum.load();
  assert.equal(calls.length, 3);
  assert.deepEqual(forum.data.posts.map(post => post.id), ['post-0', 'post-1', 'post-2']);
  assert.deepEqual(forum.data.nextCursor, { index: 3 });
  calls.length = 0;
  await forum.selectSection(dataset({ section: 'mine' }));
  assert.equal(calls.length, 1);
});
