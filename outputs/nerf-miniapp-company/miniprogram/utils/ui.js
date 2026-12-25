const { models } = require('../data/unified-catalog');
const { facets } = require('../data/facets');
const { getBrand } = require('../data/brands');
const referenceImages = require('../data/image-covers');
function label(key, value) {
  if (Array.isArray(value)) return value.map(v => label(key, v)).join(' / ');
  const facet = facets.find(f => f.key === key);
  const option = facet && facet.options.find(o => o.value === value);
  return option ? option.label : value == null ? '待核实' : String(value);
}
function run(page, action) {
  try { page.setData({ error: '' }); return action(); }
  catch (error) { page.setData({ error: error.message || '操作未保存，请重试。' }); return undefined; }
}
// WeChat asks before the back button discards a draft. A swipe back cannot be intercepted.
function guardLeave(page, dirty) {
  if (!!page.leaveGuarded === dirty) return;
  page.leaveGuarded = dirty;
  if (dirty && wx.enableAlertBeforeUnload) wx.enableAlertBeforeUnload({ message: '有内容还没有保存，确定要离开吗？' });
  if (!dirty && wx.disableAlertBeforeUnload) wx.disableAlertBeforeUnload();
}
function state() { return getApp().store ? getApp().store.snapshot() : { items: [], wanted: [], reviews: [], collectionSets: [] }; }
function collectionItems(snapshot) {
  return snapshot.items.concat(snapshot.wanted.map(id => {
    const model = models.find(m => m.variants.some(v => v.id === id));
    return model ? { modelId: model.id, variantId: id, quantity: 0, wanted: true } : null;
  }).filter(Boolean));
}
function cards(list, snapshot) {
  return list.map((m, index) => ({
    id:m.id,name:m.name,series:m.series,releaseYear:m.releaseYear,brandId:m.brandId,
    brandLabel:getBrand(m.brandId).shortLabel,brandClass:getBrand(m.brandId).className,
    cover: referenceImages[m.id] || null,
    ammoLabel: label('ammo', m.ammo),
    powerLabel: Array.from(new Set(m.units.flatMap(u => u.modes.map(mode => label('power', mode.power))))).join(' / ') || '动力待核',
    owned: snapshot.items.some(i => i.modelId === m.id && i.quantity > 0),
    ownedVariants: new Set(snapshot.items.filter(i => i.modelId === m.id && i.variantId).map(i => i.variantId)).size,
    accent: index % 3 === 1 ? 'orange' : '',
    mark: m.brandId === 'dart-zone' ? 'DZ' : m.brandId === 'xshot' ? 'XSHOT' : m.ammo === 'Rival rounds' ? 'RIVAL' : m.ammo === 'N1 darts' ? 'N1' : 'NERF'
  }));
}
function openModel(e) { wx.navigateTo({ url: '/pages/detail/detail?id=' + encodeURIComponent(e.currentTarget.dataset.id) }); }
function dateText(value) {
  const date=new Date(value), pad=n=>String(n).padStart(2,'0');
  return date.getFullYear()+'-'+pad(date.getMonth()+1)+'-'+pad(date.getDate())+' '+pad(date.getHours())+':'+pad(date.getMinutes());
}
module.exports = { label, run, guardLeave, state, cards, collectionItems, openModel, dateText };
