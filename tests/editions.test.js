'use strict';
const test=require('node:test'), assert=require('node:assert/strict'), fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..');
const personal=path.join(root,'outputs/nerf-miniapp');
const company=path.join(root,'outputs/nerf-miniapp-company');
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
