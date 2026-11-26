'use strict';
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const { models } = require('../outputs/nerf-miniapp/miniprogram/data/unified-catalog');
const nerfEvidence = require(path.join(root, 'outputs/nerf-catalog/wiki-evidence.json')).entries;
const dartZoneWiki = require(path.join(root, 'work/dartzone-wiki-raw.json')).records;
const dartZoneOfficial = require(path.join(root, 'work/dartzone-current-products-raw.json')).products;
const xshotWiki = require(path.join(root, 'work/xshot-wiki-raw.json')).records;

function loadNerfRevisionText() {
  const directory = path.join(root, 'work/nerf-wiki-revisions');
  const byPageId = new Map();
  for (const file of fs.readdirSync(directory).filter(name => name.endsWith('.json')).sort()) {
    const json = JSON.parse(fs.readFileSync(path.join(directory, file), 'utf8'));
    const pages = json.query && json.query.pages ? Object.values(json.query.pages) : [];
    for (const page of pages) {
      const revision = page.revisions && page.revisions[0] || {};
      const slot = revision.slots && revision.slots.main || {};
      const text = slot['*'] || slot.content || revision['*'] || '';
      if (page.pageid && text) byPageId.set(Number(page.pageid), text);
    }
  }
  return byPageId;
}

const nerfRevisionText = loadNerfRevisionText();

function normalizeUrl(value) {
  try {
    const url = new URL(String(value || ''));
    return decodeURIComponent(url.origin.toLowerCase() + url.pathname).replace(/\/$/, '').replace(/_/g, ' ');
  } catch (_) {
    return String(value || '').split('?')[0].replace(/\/$/, '').replace(/_/g, ' ');
  }
}

function modelUrls(model) {
  return [].concat((model.sources || []).map(source => source.url),
    ...(model.variants || []).map(variant => (variant.sources || []).map(source => source.url)))
    .filter(Boolean).map(normalizeUrl);
}

function decodeHtml(value) {
  return String(value || '').replace(/&nbsp;/gi, ' ').replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"').replace(/&#39;|&apos;/gi, "'")
    .replace(/&lt;/gi, '<').replace(/&gt;/gi, '>');
}

function cleanWiki(value) {
  let text = decodeHtml(value);
  text = text.replace(/<br\s*\/?>/gi, ' / ').replace(/<ref\b[^>]*>[\s\S]*?<\/ref>/gi, '')
    .replace(/<ref\b[^/>]*\/>/gi, '').replace(/<[^>]+>/g, ' ');
  text = text.replace(/\{\{\s*convert\s*\|\s*([^|{}]+)\s*\|\s*([^|{}]+)[^{}]*\}\}/gi, '$1 $2');
  text = text.replace(/\{\{\s*small\s*\|\s*([^{}]+)\}\}/gi, '$1');
  text = text.replace(/\{\{\s*flag\s*\|\s*([^{}]+)\}\}/gi, '$1');
  for (let i = 0; i < 4; i += 1) text = text.replace(/\{\{[^{}]*\}\}/g, ' ');
  text = text.replace(/\[\[[^\]|]+\|([^\]]+)\]\]/g, '$1').replace(/\[\[([^\]]+)\]\]/g, '$1');
  text = text.replace(/\[(?:https?:\/\/)?[^\s\]]+\s+([^\]]+)\]/g, '$1');
  return text.replace(/'{2,}/g, '').replace(/\s*\/\s*/g, ' / ').replace(/\s+/g, ' ').trim();
}

function localize(value) {
  let text = cleanWiki(value);
  const replacements = [
    [/\bSingle[- ]fire\b/gi, '单发'], [/\bSlam[- ]fire\b/gi, '速射'],
    [/\bFully automatic\b/gi, '全自动'], [/\bSemi[- ]automatic\b/gi, '半自动'], [/\bAutomatic\b/gi, '全自动'],
    [/\bMulti[- ]fire\b/gi, '多发'],
    [/\bAcceleration trigger\b/gi, '加速扳机'], [/\bBolt[- ]action\b/gi, '栓动上膛'], [/\bPump[- ]action\b/gi, '泵动上膛'],
    [/\bLever[- ]action\b/gi, '杠杆上膛'], [/\bHammer[- ]action\b/gi, '击锤上膛'],
    [/\bBreak[- ]action\b/gi, '折管装填'], [/\bSlide[- ]action\b/gi, '滑套上膛'],
    [/\bDirect[- ]prime[- ]action\b/gi, '直拉上膛'], [/\bPull[- ]back[- ]action\b/gi, '拉杆上膛'],
    [/\bDirect plunger\b/gi, '直压气筒'], [/\bReverse plunger\b/gi, '反向气筒'],
    [/\bFlywheel(?: system)?\b/gi, '飞轮系统'], [/\bSpring(?: system)?\b/gi, '弹簧系统'],
    [/\bAvailable\b/gi, '在售'], [/\bDiscontinued\b/gi, '已停产'],
    [/\bN1 Darts?\b/gi, 'N1 软弹'], [/\bElite Darts?\b/gi, 'Elite 软弹'],
    [/\bMega Darts?\b/gi, 'Mega 软弹'], [/\bHalf[- ]length darts?\b/gi, '半长软弹'],
    [/\bFull[- ]length darts?\b/gi, '全长软弹'], [/\bfoam darts?\b/gi, '泡棉软弹'],
    [/\bdart holders?\b/gi, '软弹架'], [/\bten dart clips?\b/gi, '10 发弹匣'], [/\bdart clips?\b/gi, '软弹弹匣'],
    [/(\d+)\s*darts?\b/gi, '$1 发软弹'], [/(\d+)\s*rounds?\b/gi, '$1 枚球形弹'],
    [/(\d+)\s*discs?\b/gi, '$1 枚碟形弹'], [/\bDarts?\b/gi, '软弹'],
    [/\bRounds?\b/gi, '球形弹'], [/\bDiscs?\b/gi, '碟形弹'],
    [/\bclip\b/gi, '弹匣'], [/\bdrum\b/gi, '鼓式弹仓'], [/\bcylinder\b/gi, '转轮'],
    [/\bshoulder stock\b/gi, '枪托'], [/\bbarrel extension\b/gi, '枪管延长件'],
    [/\bnozzle attachment\b/gi, '枪口组件'], [/\bbipod\b/gi, '两脚架'],
    [/\bforegrip\b/gi, '前握把'], [/\bscope\b/gi, '瞄具'], [/\bsight\b/gi, '瞄具'],
    [/\bInstructions\b/gi, '说明书'], [/\band\b/gi, '和'],
    [/(\d+(?:\.\d+)?)\s*feet?\s+long\b/gi, '$1 英尺长'], [/(\d+(?:\.\d+)?)\s*inches?\b/gi, '$1 英寸'],
    [/\(firing\)/gi, '（发射）'], [/\(storage\)/gi, '（储弹）']
  ];
  replacements.forEach(([pattern, replacement]) => { text = text.replace(pattern, replacement); });
  return text.replace(/,\s*/g, '、').replace(/\s*\/\s*/g, ' / ').replace(/\(([^()]*)\)/g, '（$1）').trim();
}

function parseInfobox(text) {
  const start = String(text || '').search(/\{\{\s*Infobox[ _]blaster/i);
  if (start < 0) return {};
  const fields = {};
  const lines = String(text).slice(start).split(/\r?\n/);
  for (const line of lines) {
    if (/^\s*\}\}/.test(line)) break;
    const match = line.match(/^\s*\|\s*([^=]+?)\s*=\s*(.*)$/);
    if (!match) continue;
    const key = match[1].trim().toLowerCase().replace(/[^a-z0-9]+/g, '');
    let value = match[2];
    const opens = (value.match(/\{\{/g) || []).length;
    let closes = (value.match(/\}\}/g) || []).length;
    while (closes > opens && /\}\}\s*$/.test(value)) { value = value.replace(/\}\}\s*$/, ''); closes -= 1; }
    fields[key] = localize(value);
  }
  return fields;
}

function structuredInfobox(record) {
  const box = (record.infoboxes || []).find(item => /infobox.blaster/i.test(item.template || '')) || record.infoboxes && record.infoboxes[0];
  if (!box) return {};
  return Object.fromEntries((box.fields || []).map(field => [String(field.key).toLowerCase().replace(/[^a-z0-9]+/g, ''), localize(field.display_text)]));
}

function includedContents(text) {
  const match = String(text || '').match(/\n==+\s*(?:Included contents|Contents)\s*==+\s*([\s\S]*?)(?=\n==+|$)/i);
  if (!match) return '';
  const items = Array.from(new Set(match[1].split(/\r?\n/).filter(line => /^\s*\*/.test(line))
    .map(line => localize(line.replace(/^\s*\*+\s*/, ''))).filter(Boolean))).slice(0, 12);
  const value = items.join('、');
  return value.length > 360 ? value.slice(0, 357) + '…' : value;
}

function officialIncluded(html) {
  const section = String(html || '').match(/(?:what(?:'|&#39;)?s in|includes?|contents?)[\s\S]*?<ul[^>]*>([\s\S]*?)<\/ul>/i);
  if (!section) return '';
  return Array.from(new Set(Array.from(section[1].matchAll(/<li[^>]*>([\s\S]*?)<\/li>/gi))
    .map(match => localize(match[1])).filter(Boolean))).slice(0, 12).join('、');
}

function productHandle(url) {
  const match = String(url || '').match(/dartzoneblasters\.com\/products\/([^/?#]+)/i);
  return match ? match[1].toLowerCase() : '';
}

const nerfByUrl = new Map();
nerfEvidence.forEach(record => [record.page_url, record.revision_url].forEach(url => nerfByUrl.set(normalizeUrl(url), record)));
const dartByUrl = new Map(dartZoneWiki.map(record => [normalizeUrl(record.pageUrl), record]));
const xshotByUrl = new Map(xshotWiki.map(record => [normalizeUrl(record.pageUrl), record]));
const officialByHandle = new Map(dartZoneOfficial.map(product => [String(product.handle).toLowerCase(), product]));

function firstMatch(model, sourceMap) {
  return modelUrls(model).map(url => sourceMap.get(url)).find(Boolean) || null;
}

function firstOfficial(model) {
  const handles = [].concat((model.sources || []).map(source => productHandle(source.url)),
    ...(model.variants || []).map(variant => (variant.sources || []).map(source => productHandle(source.url)))).flat().filter(Boolean);
  return handles.map(handle => officialByHandle.get(handle)).find(Boolean) || null;
}

function take(fields, names) {
  return names.map(name => fields[name]).find(Boolean) || '';
}

function compactSpecs(fields, included, extra) {
  const row = {};
  const map = {
    c: ['capacity', 'stockammunitioncapacity'], p: ['primemech', 'primingmechanism'],
    f: ['firemode', 'modeoffire'], i: ['internals', 'type'], b: ['batteries', 'batteriesrequired'],
    z: ['size', 'dimensions'], w: ['weight'], n: ['productnumber', 'productnumber2', 'allproductnumbers'],
    r: ['rof', 'rateoffire'], s: ['fps'], g: ['range', 'firingrange'], t: ['status']
  };
  Object.entries(map).forEach(([key, names]) => { const value = take(fields, names); if (value) row[key] = value; });
  if (included) row.k = included;
  if (extra && extra.s && !row.s) row.s = extra.s;
  if (extra && extra.k && !row.k) row.k = extra.k;
  return row;
}

function buildRow(model) {
  if (model.brandId === 'nerf') {
    const record = firstMatch(model, nerfByUrl);
    return record ? compactSpecs(structuredInfobox(record), includedContents(nerfRevisionText.get(Number(record.page_id)) || '')) : {};
  }
  if (model.brandId === 'dart-zone') {
    const record = firstMatch(model, dartByUrl);
    if (record) return compactSpecs(parseInfobox(record.text), includedContents(record.text));
    const official = firstOfficial(model);
    if (!official) return {};
    const text = cleanWiki(official.body_html);
    const speed = text.match(/\b(\d{2,3})\s*FPS\b/i);
    return compactSpecs({}, '', { s: speed ? speed[1] + ' FPS' : '', k: officialIncluded(official.body_html) });
  }
  if (model.brandId === 'xshot') {
    const record = firstMatch(model, xshotByUrl);
    return record ? compactSpecs(parseInfobox(record.text), includedContents(record.text)) : {};
  }
  return {};
}


const facts = {};
for (const model of models) {
  const record = model.brandId === 'nerf' ? firstMatch(model, nerfByUrl)
    : firstMatch(model, model.brandId === 'dart-zone' ? dartByUrl : xshotByUrl);
  const source = record && {
    url: record.revision_url || record.page_url || record.pageUrl,
    pageId: record.page_id || record.pageId
  };
  facts[model.id] = { specs: buildRow(model), source };
}
fs.writeFileSync(path.join(__dirname, 'model-facts.json'), JSON.stringify(facts, null, 2) + '\n');
