'use strict';

const facets = [
  { key: 'ammo', label: '弹种', options: [
    { value: '', label: '全部' }, { value: 'NERF soft darts', label: '软镖（具体适配待核）' },
    { value: 'Elite darts', label: 'Elite 软镖' }, { value: 'N1 darts', label: 'N1 软镖' },
    { value: 'Rival rounds', label: 'Rival 球弹' }, { value: 'Mega Whistler darts', label: 'Mega 啸叫软镖' },
    { value: 'Mega darts', label: 'Mega 软镖' }, { value: 'Mega XL darts', label: 'Mega XL 软镖' },
    { value: 'Zombie Strike darts', label: 'Zombie Strike 软镖' }, { value: 'Whistler darts', label: 'Whistler 啸叫软镖' },
    { value: 'Nerf missiles', label: 'NERF 泡棉导弹' }, { value: 'Rival Accu-Rounds', label: 'Rival Accu-Rounds 球弹' }
  ] },
  { key: 'power', label: '动力', options: [
    { value: '', label: '全部' }, { value: 'manual', label: '手动' }, { value: 'electric', label: '电动' }, { value: 'unknown', label: '待核实' }
  ] },
  { key: 'priming', label: '上膛与储能', options: [
    { value: '', label: '全部' }, { value: 'pump', label: '泵动' }, { value: 'slide', label: '顶部滑套' },
    { value: 'bolt', label: '拉栓' }, { value: 'break', label: '中折' }, { value: 'hammer', label: '击锤' },
    { value: 'lever', label: '杠杆' }, { value: 'pull_handle', label: '拉杆' }, { value: 'trigger_prime', label: '扳机兼上膛' },
    { value: 'bow_draw', label: '直接拉弦' }, { value: 'air_pump', label: '多次打气储能' },
    { value: 'motor', label: '无需逐发手动上膛' }, { value: 'other', label: '其他动作' }, { value: 'unknown', label: '待核实' }
  ] },
  { key: 'feed', label: '供弹结构', options: [
    { value: '', label: '全部' }, { value: 'detachable_mag', label: '可拆卸弹匣' }, { value: 'integral_mag', label: '内置弹仓' },
    { value: 'cylinder', label: '旋转弹巢／固定弹鼓' }, { value: 'direct_barrels', label: '固定发射管' },
    { value: 'shell_chamber', label: '单壳弹膛' }, { value: 'indexing_clip', label: '索引式弹条' },
    { value: 'belt', label: '弹链' }, { value: 'hopper', label: '料斗' }, { value: 'other', label: '其他结构' }, { value: 'unknown', label: '待核实' }
  ] },
  { key: 'loading', label: '装填方式', options: [
    { value: '', label: '全部' }, { value: 'front', label: '前装软弹' }, { value: 'magazine', label: '装填／更换弹匣' },
    { value: 'breech_shell', label: '开膛装弹壳' }, { value: 'breech_direct', label: '开膛直接填弹' },
    { value: 'loading_port', label: '装填口逐枚填弹' }, { value: 'bulk', label: '打开料斗批量加弹' },
    { value: 'belt_load', label: '装填／安装弹链' }, { value: 'other', label: '其他装填' }, { value: 'unknown', label: '待核实' }
  ] },
  { key: 'firing', label: '发射循环', options: [
    { value: '', label: '全部' }, { value: 'manual_trigger', label: '手动上膛后发射' }, { value: 'semi_auto', label: '半自动逐发' },
    { value: 'full_auto', label: '自动连发' }, { value: 'burst', label: '定长连发' }, { value: 'trigger_prime', label: '扳机兼上膛击发' },
    { value: 'direct_release', label: '直接释放／推动发射' }, { value: 'other', label: '其他方式' }, { value: 'unknown', label: '待核实' }
  ] },
  { key: 'projectiles', label: '单次射出', options: [
    { value: '', label: '全部' }, { value: 'one', label: '单枚' }, { value: 'two', label: '双枚齐射' },
    { value: 'three', label: '三枚齐射' }, { value: 'unknown', label: '待核实' }
  ] },
  { key: 'features', label: '玩法特点', options: [
    { value: 'slam_fire', label: 'Slam-fire（需反复上膛）' }, { value: 'multi_shot', label: '多枚齐射' },
    { value: 'double_barrel', label: '双管' }, { value: 'shells', label: '使用弹壳' }, { value: 'ejection', label: '抛壳' }
  ] },
  { key: 'region', label: '销售地区', options: [
    { value: '', label: '全部' }, { value: 'CN', label: '中国大陆' }, { value: 'US', label: '美国资料' },
    { value: 'AU', label: '澳大利亚资料' }, { value: 'unknown', label: '地区待确认' }
  ] },
  { key: 'trigger', label: '扳机颜色', options: [
    { value: '', label: '全部' }, { value: 'orange', label: '橙扳机' }, { value: 'grey', label: '灰扳机' }, { value: 'unknown', label: '颜色待确认' }
  ] }
];

module.exports = { facets };
