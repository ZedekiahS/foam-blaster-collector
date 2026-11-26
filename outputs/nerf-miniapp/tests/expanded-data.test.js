const test=require('node:test'),assert=require('node:assert/strict');
const {models,facets,researchModels}=require('../miniprogram/data/catalog');
const {entries,meta}=require('../miniprogram/data/directory');
const directoryImages=require('../miniprogram/data/directory-images');
const {meta:normalizedMeta,models:normalizedModels}=require('../miniprogram/data/normalized-directory');
const {filterModels}=require('../miniprogram/core/catalog');
test('扩充型号保留来源与未知版本，历史目录不伪装成型号或版本',()=>{
 assert.equal(new Set(models.map(m=>m.id)).size,models.length);
 const old=new Set(researchModels.map(m=>m.id));
 models.filter(m=>!old.has(m.id)).forEach(m=>{assert.ok(m.sources.every(s=>/^https:\/\//.test(s.url)));assert.deepEqual(m.variants,[]);});
 assert.equal(entries.length,meta.sourcePages);assert.equal(new Set(entries.map(e=>e.id)).size,entries.length);
 assert.equal(meta.historicalCompleteness,'unknown');
 assert.equal(entries.filter(e=>/^hyperfire$/i.test(e.name)).length,2);
 assert.notEqual(entries.find(e=>e.name==='Hyperfire').modelId,entries.find(e=>e.name==='HyperFire').modelId);
 assert.equal(Object.keys(directoryImages).length,entries.length);
 assert.ok(Object.values(directoryImages).every(image=>/^https:\/\/static\.wikia\.nocookie\.net\//.test(image.src)&&image.rightsStatus==='reference_only'));
});
test('目录首轮归并覆盖每条普通来源，并把版本和地区发行保留在型号下',()=>{
 const normal=entries.filter(entry=>!entry.special);
 const releaseIds=normalizedModels.flatMap(model=>model.releases.map(release=>release.entryId));
 assert.equal(normalizedMeta.sourceEntries,normal.length);
 assert.equal(normalizedMeta.normalizedModels,731);
 assert.equal(normalizedMeta.groupedModelFamilies,72);
 assert.equal(releaseIds.length,normal.length);
 assert.equal(new Set(releaseIds).size,normal.length);
 assert.deepEqual(new Set(releaseIds),new Set(normal.map(entry=>entry.id)));
 const stryfe=normalizedModels.find(model=>model.name==='Stryfe');
 assert.equal(stryfe.verifiedModelId,'stryfe');
 assert.deepEqual(stryfe.releases.map(release=>release.versionLabel),['N-Strike Elite','Elite XD','N-Strike Modulus','BattleCamo']);
 assert.ok(normalizedModels.some(model=>model.name==='Stryfe (Micro Shots)'&&model.releases.length===1));
 assert.ok(stryfe.releases.some(release=>release.regionalReleases.some(record=>record.region==='美国')));
 assert.equal(normalizedMeta.regionReleaseRecords,normalizedMeta.regionEvidenceRecords+normalizedMeta.regionPendingRecords);
});
test('新增玩法可筛到Slam-fire与双枚齐射，且不把Slam-fire当全自动',()=>{
 const slam=filterModels(models,{features:['slam_fire']}).map(m=>m.id);
 ['strongarm','disruptor','rampage'].forEach(id=>assert.ok(slam.includes(id)));
 assert.ok(filterModels(models,{features:['multi_shot'],projectiles:'two'}).some(m=>m.id==='abolisher'));
 assert.equal(filterModels(models,{features:['slam_fire'],firing:'full_auto'}).length,0);
});
test('新增模式都使用现有筛选枚举，未声明的值不能悄悄消失',()=>{
 const options=Object.fromEntries(facets.map(f=>[f.key,new Set(f.options.map(o=>o.value))]));
 models.forEach(m=>m.units.forEach(u=>u.modes.forEach(mode=>{
  ['ammo','power','priming','feed','loading','firing','projectiles'].forEach(k=>assert.ok(mode[k]==null||options[k].has(mode[k]),m.id+' '+k+'='+mode[k]));
  mode.features.forEach(f=>assert.ok(options.features.has(f),m.id+' feature='+f));
 }))); 
});
test('型号首次发行年份支持精确年份和范围筛选',()=>{
 models.forEach(model=>assert.ok(Number.isInteger(model.releaseYear),model.id+' 缺少首次发行年份'));
 const in2024=filterModels(models,{releaseYear:'2024'}).map(model=>model.id);
 assert.ok(in2024.includes('sprinter'));
 assert.ok(!in2024.includes('stryfe'));
 assert.ok(filterModels(models,{q:'2024'}).some(model=>model.id==='sprinter'));
 const stryfe=models.find(model=>model.id==='stryfe');
 assert.equal(stryfe.releaseYear,2013);
 assert.ok(filterModels(models,{year:'2020s'}).every(model=>model.releaseYear>=2020));
});
