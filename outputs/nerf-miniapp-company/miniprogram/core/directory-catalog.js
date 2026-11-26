'use strict';

const FAMILY_ORDER = ['n-series','elite','rival','n-strike','modulus','mega','ultra','hyper','zombie','fortnite','alpha','roblox','minecraft','marvel','star-wars','rebelle','dart-tag','classic','other'];

function norm(value) { return String(value || '').normalize('NFKC').toLowerCase(); }
function exactYear(value) { const match = String(value || '').match(/(?:19|20)\d{2}/); return match ? Number(match[0]) : null; }
function cleanText(value) { return String(value || '').replace(/&#91;\s*\d+\s*&#93;/g,'').replace(/\[\s*\d+\s*\]/g,'').trim(); }

function family(series) {
  const value = norm(series);
  if (/^n series\b/.test(value)) return { key:'n-series', label:'N Series' };
  if (/elite 2\.0|n-strike elite|elite jr/.test(value) || value === '精英 2.0') return { key:'elite', label:'Elite 精英系列' };
  if (/^rival\b/.test(value)) return { key:'rival', label:'Rival 竞争者系列' };
  if (/modulus/.test(value)) return { key:'modulus', label:'Modulus 模组系列' };
  if (/mega/.test(value)) return { key:'mega', label:'Mega 大弹系列' };
  if (/^n-strike\b/.test(value)) return { key:'n-strike', label:'N-Strike 经典系列' };
  if (/ultra/.test(value)) return { key:'ultra', label:'Ultra 系列' };
  if (/^hyper\b/.test(value)) return { key:'hyper', label:'Hyper 系列' };
  if (/zombie strike/.test(value)) return { key:'zombie', label:'Zombie Strike 僵尸打击系列' };
  if (/fortnite/.test(value)) return { key:'fortnite', label:'Fortnite 系列' };
  if (/alpha strike/.test(value)) return { key:'alpha', label:'Alpha Strike 系列' };
  if (/roblox/.test(value)) return { key:'roblox', label:'Roblox 联名系列' };
  if (/minecraft/.test(value)) return { key:'minecraft', label:'Minecraft 联名系列' };
  if (/marvel|assembler gear/.test(value)) return { key:'marvel', label:'Marvel 联名系列' };
  if (/star wars/.test(value)) return { key:'star-wars', label:'Star Wars 联名系列' };
  if (/rebelle/.test(value)) return { key:'rebelle', label:'Rebelle 系列' };
  if (/dart tag/.test(value)) return { key:'dart-tag', label:'Dart Tag 系列' };
  if (/^(original|action|air tech|max force|supermaxx)/.test(value)) return { key:'classic', label:'早期经典系列' };
  return { key:'other', label:'其他与联名系列' };
}

function yearMatches(year, range) {
  if (!range) return true;
  if (!year) return range === 'unknown';
  if (range === 'before2010') return year < 2010;
  if (range === '2010s') return year >= 2010 && year < 2020;
  if (range === '2020s') return year >= 2020;
  return true;
}

function seriesMatches(series, selected) {
  if (!selected) return true;
  const source = norm(series), target = norm(selected);
  if (target === 'rival') return /^rival\b/.test(source);
  if (target === 'n-strike elite') return /n-strike elite|elite 2\.0/.test(source);
  if (target === '精英 2.0') return /elite 2\.0/.test(source);
  return source === target || source.includes(target);
}

function ammoMatches(ammo, selected) {
  if (!selected) return true;
  const value = norm(ammo);
  if (selected === 'Elite darts') return /elite|accustrike|fortnite dart/.test(value);
  if (selected === 'Rival rounds') return /rival|high-impact round|accu-round/.test(value);
  if (selected === 'N1 darts') return /\bn1\b/.test(value);
  if (selected === 'NERF soft darts') return /dart|软镖/.test(value);
  if (selected === 'Nerf missiles') return /missile|rocket/.test(value);
  return value.includes(norm(selected).replace(/s$/, ''));
}

function filterEntries(entries, query, filters, verifiedIds) {
  const words = norm(query).trim().split(/\s+/).filter(Boolean);
  const releaseYear = Number(filters.releaseYear) || null;
  return entries.filter(entry => {
    if (entry.special) return false;
    if (verifiedIds && (!entry.modelId || !verifiedIds.has(entry.modelId))) return false;
    const year = exactYear(entry.year);
    if (releaseYear && year !== releaseYear) return false;
    if (!yearMatches(year, filters.year)) return false;
    if (!seriesMatches(entry.series, filters.series)) return false;
    if (!ammoMatches(entry.ammo, filters.ammo)) return false;
    const haystack = norm([entry.name,entry.series,entry.ammo,entry.year].concat(entry.aliases || [],(entry.facts || []).map(fact => fact.value)).join(' '));
    return words.every(word => haystack.includes(word));
  });
}

function filterNormalizedModels(models, entries, query, filters, verifiedIds) {
  const matchingIds=new Set(filterEntries(entries,query,filters,verifiedIds).map(entry=>entry.id));
  return models.filter(model=>{
    if(verifiedIds&&(!model.verifiedModelId||!verifiedIds.has(model.verifiedModelId)))return false;
    return model.releases.some(release=>matchingIds.has(release.entryId));
  });
}

function firingLabel(entry) {
  const facts = entry.facts || [];
  const fire = facts.find(fact => fact.label === '发射方式');
  const prime = facts.find(fact => fact.label === '上膛动作');
  return fire ? fire.value : prime ? prime.value : '玩法待核';
}

function card(entry, context, index) {
  const model = entry.modelId ? context.modelsById[entry.modelId] : null;
  const official = entry.modelId ? context.officialImages[entry.modelId] : null;
  const community = context.communityImages[entry.id] || null;
  const cover = official || community;
  const collectionItems = context.snapshot.items || [];
  return {
    id:'entry-'+entry.id,entryId:entry.id,modelId:entry.modelId || '',name:entry.name,series:entry.series,
    yearLabel:cleanText(entry.year),releaseYear:exactYear(entry.year),ammoLabel:cleanText(entry.ammo) || '弹种待核',powerLabel:cleanText(firingLabel(entry)),
    cover:cover,imageKind:official ? 'official' : cover ? 'community' : '',imageCredit:official ? '官方型号参考图' : cover ? '百科资料参考图' : '型号图片待补',
    verified:!!model,owned:!!model && collectionItems.some(item => item.modelId === model.id && item.quantity > 0),
    ownedVariants:model ? new Set(collectionItems.filter(item => item.modelId === model.id && item.variantId).map(item => item.variantId)).size : 0,
    accent:index % 3 === 1 ? 'orange' : '',mark:/rival/i.test(entry.ammo || entry.series) ? 'RIVAL' : /\bn1\b/i.test(entry.ammo) ? 'N1' : 'NERF'
  };
}

function cards(entries, context) {
  return entries.map((entry,index) => card(entry,context,index)).sort((a,b) => {
    const af=family(a.series),bf=family(b.series),ai=FAMILY_ORDER.indexOf(af.key),bi=FAMILY_ORDER.indexOf(bf.key);
    return ai-bi || a.series.localeCompare(b.series,'en') || (b.releaseYear || 0)-(a.releaseYear || 0) || a.name.localeCompare(b.name,'en');
  });
}

function normalizedCards(models, entries, context) {
  const entriesById=Object.fromEntries(entries.map(entry=>[entry.id,entry]));
  return models.map((entity,index)=>{
    const releases=entity.releases.map(release=>({release,entry:entriesById[release.entryId]})).filter(item=>item.entry);
    const primary=entriesById[entity.primaryEntryId]||(releases[0]&&releases[0].entry)||{};
    const model=entity.verifiedModelId?context.modelsById[entity.verifiedModelId]:null;
    const official=entity.verifiedModelId?context.officialImages[entity.verifiedModelId]:null;
    const community=context.communityImages[primary.id]||null;
    const cover=official||community;
    const collectionItems=context.snapshot.items||[];
    const ammo=Array.from(new Set(releases.map(item=>cleanText(item.entry.ammo)).filter(Boolean)));
    const familyKeys=Array.from(new Set(releases.map(item=>family(item.entry.series).key)));
    const regionRecords=entity.releases.flatMap(release=>release.regionalReleases||[]);
    const knownRegions=new Set(regionRecords.filter(record=>!record.pending).map(record=>record.region));
    const yearLabel=entity.firstYear?(entity.lastYear&&entity.lastYear!==entity.firstYear?entity.firstYear+'–'+entity.lastYear:String(entity.firstYear)):cleanText(primary.year);
    return {
      id:'normalized-'+entity.id,directoryModelId:entity.id,entryId:primary.id,modelId:entity.verifiedModelId||'',name:entity.name,
      series:primary.series||'系列待整理',familyKeys,yearLabel,releaseYear:entity.firstYear,
      ammoLabel:ammo.length>2?ammo.slice(0,2).join(' / ')+' 等':ammo.join(' / ')||'弹种待核',
      powerLabel:entity.releases.length+' 个版本资料 · '+(knownRegions.size||'地区待核')+(knownRegions.size?' 个地区':''),
      versionCount:entity.releases.length,regionCount:knownRegions.size,mergeConfidence:entity.mergeConfidence,
      statusLabel:model?'完整详情':entity.releases.length>1?'已归并':'型号档案',
      cover,imageKind:official?'official':cover?'community':'',imageCredit:official?'官方型号参考图':cover?'百科资料参考图':'型号图片待补',
      verified:!!model,owned:!!model&&collectionItems.some(item=>item.modelId===model.id&&item.quantity>0),
      ownedVariants:model?new Set(collectionItems.filter(item=>item.modelId===model.id&&item.variantId).map(item=>item.variantId)).size:0,
      accent:index%3===1?'orange':'',mark:/rival/i.test(primary.ammo||primary.series)?'RIVAL':/\bn1\b/i.test(primary.ammo)?'N1':'NERF'
    };
  }).sort((a,b)=>{
    const af=family(a.series),bf=family(b.series),ai=FAMILY_ORDER.indexOf(af.key),bi=FAMILY_ORDER.indexOf(bf.key);
    return ai-bi||a.series.localeCompare(b.series,'en')||(b.releaseYear||0)-(a.releaseYear||0)||a.name.localeCompare(b.name,'en');
  });
}

function groups(visibleCards, allCards) {
  const totals={}, seriesTotals={};
  allCards.forEach(item => { const info=family(item.series); totals[info.key]=(totals[info.key]||0)+1; const key=info.key+'\u0000'+item.series; seriesTotals[key]=(seriesTotals[key]||0)+1; });
  const map={};
  visibleCards.forEach(item => { const info=family(item.series); if(!map[info.key])map[info.key]={key:info.key,label:info.label,items:[],seriesMap:{}}; map[info.key].items.push(item); if(!map[info.key].seriesMap[item.series])map[info.key].seriesMap[item.series]=[]; map[info.key].seriesMap[item.series].push(item); });
  return FAMILY_ORDER.filter(key=>map[key]).map(key=>{const group=map[key],names=Object.keys(group.seriesMap).sort((a,b)=>a.localeCompare(b,'en'));return {key,label:group.label,count:totals[key]||group.items.length,items:group.items,subgroups:names.map(name=>({key:name,label:name,count:seriesTotals[key+'\u0000'+name]||group.seriesMap[name].length,items:group.seriesMap[name]}))};});
}

function needsVerifiedData(filters) {
  if (filters.collection && filters.collection !== 'all') return true;
  return ['power','priming','feed','loading','firing','projectiles','region','trigger'].some(key=>filters[key]) || (filters.features && filters.features.length);
}

module.exports={FAMILY_ORDER,norm,exactYear,cleanText,family,filterEntries,filterNormalizedModels,cards,normalizedCards,groups,needsVerifiedData};
