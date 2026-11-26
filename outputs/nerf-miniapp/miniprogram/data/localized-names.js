'use strict';

// Domestic product names are keyed by the normalized catalogue model id.
// A name is promoted to the main UI only when the English model and regional
// product code can be matched. Community translations belong in aliases, not
// in this file.
module.exports = {
  'shockwave': {
    zhCN: '震荡波发射器', sourceTier: 'brand-official', sourceLabel: '孩之宝官方中文说明书',
    sourceUrl: 'https://assets-us-01.kc-usercontent.com/500e0a65-283d-00ef-33b2-7f1f20488fe2/f7116ad0-4b5e-4603-a23b-9ff76eb32605/E9531SA20_INST_NER_ELITE_2_SHOCKWAVE_RD_15_REV_FAR.pdf',
    regionalProductCode: 'E9531'
  },
  'nerf-dir-commander-rd-6-84576': {
    zhCN: '指挥官发射器', sourceTier: 'regulator-cn', sourceLabel: '上海市市场监督管理局',
    sourceUrl: 'https://scjgj.sh.gov.cn/923/20231011/2c984a728b175e28018b1ce49af02f4e.html', regionalProductCode: 'E9486'
  },
  'nerf-dir-pinpoint-91668': {
    zhCN: '准星发射器', sourceTier: 'regulator-cn', sourceLabel: '上海市市场监督管理局',
    sourceUrl: 'https://scjgj.sh.gov.cn/923/20251216/2c984a729a0b6239019b265dae414fb7.html', regionalProductCode: 'F8622'
  },
  'nerf-dir-agility-91661': {
    zhCN: '狐影发射器', sourceTier: 'regulator-cn', sourceLabel: '上海市市场监督管理局',
    sourceUrl: 'https://scjgj.sh.gov.cn/923/20251216/2c984a729a0b6239019b265dae414fb7.html', regionalProductCode: 'F8630',
    productCodeConflict: { catalogue: 'F8629', mainlandSource: 'F8630' }
  },
  'nerf-dir-infinite-91674': {
    zhCN: '星尘发射器', sourceTier: 'official-store', sourceLabel: '京东 NERF 自营',
    sourceUrl: 'https://www.jd.com/brand/6196c809d3721b556157.html', regionalProductCode: 'F8632'
  },
  'nerf-dir-ward-92108': {
    zhCN: '卫士发射器', sourceTier: 'official-store', sourceLabel: '京东 NERF 自营',
    sourceUrl: 'https://www.jd.com/jiage/623393c3744185eaeaf2.html', regionalProductCode: 'G0349'
  },
  'nerf-dir-shadow-storm-91837': {
    zhCN: '暗影风暴发射器', sourceTier: 'official-store', sourceLabel: '京东 NERF 自营',
    sourceUrl: 'https://www.jd.com/jiage/623393c3744185eaeaf2.html', regionalProductCode: 'G0350'
  },
  'nerf-dir-strikeback-92140': {
    zhCN: '反击发射器', sourceTier: 'official-store', sourceLabel: '京东 NERF 自营',
    sourceUrl: 'https://www.jd.com/jiage/623393c3744185eaeaf2.html', regionalProductCode: 'G0219'
  },
  'sprinter': {
    zhCN: '刺刃之光发射器', sourceTier: 'official-store', sourceLabel: '京东 NERF 自营',
    sourceUrl: 'https://www.jd.com/jiage/623393c3744185eaeaf2.html', regionalProductCode: 'F8626'
  },
  'nerf-dir-speed-88872': {
    zhCN: '极光天速发射器', sourceTier: 'official-store', sourceLabel: '京东 NERF 自营',
    sourceUrl: 'https://www.jd.com/phb/key_6233452a9534b2782f14.html', regionalProductCode: 'F4930'
  },
  'nerf-dir-arctic-zerostriker-91998': {
    zhCN: '雪狐狙击手发射器', sourceTier: 'official-store', sourceLabel: '京东 NERF 自营',
    sourceUrl: 'https://www.jd.com/brand/6196c809d3721b556157.html', regionalProductCode: 'G1764'
  },
  'nerf-dir-cyberlight-ghost-92119': {
    zhCN: '赛博猎手发射器', sourceTier: 'official-store', sourceLabel: '京东 NERF 自营',
    sourceUrl: 'https://www.jd.com/brand/6196c809d3721b556157.html', regionalProductCode: 'G1825'
  },
  'nerf-dir-shadowspeed-recon-92122': {
    zhCN: '烈焰龙纹发射器', sourceTier: 'official-store', sourceLabel: '京东 NERF 自营',
    sourceUrl: 'https://www.jd.com/brand/6196c809d3721b556157.html', regionalProductCode: 'G1760'
  },
  'nerf-dir-galactic-commander-92006': {
    zhCN: '银河统帅发射器', sourceTier: 'official-store', sourceLabel: '京东 NERF 自营',
    sourceUrl: 'https://www.jd.com/jiage/623393c3744185eaeaf2.html', regionalProductCode: 'G1581'
  },
  'nerf-dir-bumblebee-91127': {
    zhCN: '变形金刚大黄蜂发射器', sourceTier: 'authorized-retail', sourceLabel: '玩具反斗城中国',
    sourceUrl: 'https://www.toysruschina.com/zh-cn/nerf-ink-buzz-10046485.html', regionalProductCode: 'F9720'
  },
  'nerf-dir-two-79263': {
    zhCN: '极光2号发射器', sourceTier: 'official-store', sourceLabel: '京东 NERF 自营',
    sourceUrl: 'https://www.jd.com/jiage/62335c2fc1ad6dfc6bae.html', regionalProductCode: 'E7922'
  },
  'nerf-dir-strike-89020': {
    zhCN: '雷霆发射器', sourceTier: 'official-store', sourceLabel: '京东 NERF 自营',
    sourceUrl: 'https://www.jd.com/jiage/62335c2fc1ad6dfc6bae.html', regionalProductCode: 'F6025'
  },
  'xshot-xshot-flux': {
    zhCN: '能量者发射器', sourceTier: 'authorized-retail', sourceLabel: '玩具反斗城中国',
    sourceUrl: 'https://www.toysruschina.com/zh-cn/zuru-x-shot-skins-flux---assorted-1165867.html', regionalProductCode: '36516'
  },
  'xshot-xshot-insanity-rage-fire': {
    zhCN: '怒火燃烧转管发射器', sourceTier: 'authorized-retail', sourceLabel: '玩具反斗城中国',
    sourceUrl: 'https://www.toysruschina.com/zh-cn/x-shot-insanity-series-1-motorized-rage-fire-gatlin%C2%A0gun-72darts-10026973.html', regionalProductCode: '36605'
  },
  'xshot-xshot-chaos-orbit': {
    zhCN: '奥比特战术轨道发射器', sourceTier: 'authorized-retail', sourceLabel: '玩具反斗城中国',
    sourceUrl: 'https://www.toysruschina.com/zh-cn/outdoor-and-sports/'
  },
  'nerf-dir-echo-cs-10-84772': {
    zhCN: '疾风发射器', sourceTier: 'brand-official', sourceLabel: '孩之宝官方中文说明书',
    sourceUrl: 'https://assets-us-01.kc-usercontent.com/500e0a65-283d-00ef-33b2-7f1f20488fe2/28d5514b-76f8-4573-9cbf-bccbad629c48/E9534SA20_INST_NER_ELITE_2.0_ECHO_CS_10_FAR.pdf', regionalProductCode: 'E9534'
  },
  'nerf-dir-pathfinder-xxii-1200-88648': {
    zhCN: '探路者发射器', sourceTier: 'brand-official', sourceLabel: '孩之宝官方中文说明书',
    sourceUrl: 'https://content.syndigo.com/asset/88f8f6bf-d7d2-4dba-999e-a27a6d602126/original.pdf', regionalProductCode: 'F3960'
  },
  'nerf-dir-mirage-xxiv-800-91741': {
    zhCN: '魅影发射器', sourceTier: 'official-store', sourceLabel: '京东 NERF 自营',
    sourceUrl: 'https://www.jd.com/zuozhe/62335c2fc1ad6dfc6bae.html', regionalProductCode: 'F8444'
  },
  'nerf-dir-turbine-cs-18-84569': {
    zhCN: '星速发射器', sourceTier: 'authorized-retail', sourceLabel: '玩具反斗城中国',
    sourceUrl: 'https://www.toysruschina.com/zh-cn/nerf-elite-2.0-turbine-cs-18-motorized-blaster-1065307.html', regionalProductCode: 'E9482'
  },
  'nerf-dir-terrodak-90105': {
    zhCN: '翼龙发射器', sourceTier: 'official-store', sourceLabel: '京东 NERF 自营',
    sourceUrl: 'https://www.jd.com/jiage/6233b879efccc9233843.html', regionalProductCode: 'F6314'
  },
  'nerf-dir-phoenix-cs-6-84858': {
    zhCN: '涅磐发射器', sourceTier: 'official-store', sourceLabel: '京东 NERF 自营',
    sourceUrl: 'https://www.jd.com/jiage/6233e240f91a161a1f04.html', regionalProductCode: 'E9962'
  },
  'nerf-dir-palarandusk-90269': {
    zhCN: '火龙与地下城金龙发射器', sourceTier: 'official-store', sourceLabel: '京东 NERF 自营',
    sourceUrl: 'https://www.jd.com/jiage/6233b879efccc9233843.html', regionalProductCode: 'F6273'
  },
  'xshot-xshot-hawk-eye': {
    zhCN: '鹰眼发射器', sourceTier: 'authorized-retail', sourceLabel: '玩具反斗城中国',
    sourceUrl: 'https://www.toysruschina.com/zh-cn/zuru-x-shot-s001-an-x-shot-excel-hawk-eye-1128955.html'
  },
  'xshot-xshot-last-stand': {
    zhCN: '拼搏者发射器', sourceTier: 'authorized-retail', sourceLabel: '玩具反斗城中国',
    sourceUrl: 'https://www.toysruschina.com/zh-cn/xshot-x-skins-ghost-last-stand-10007594.html', regionalProductCode: '36518P'
  },
  'xshot-xshot-quick-slide': {
    zhCN: '速滑弹夹发射器', sourceTier: 'authorized-retail', sourceLabel: '玩具反斗城中国',
    sourceUrl: 'https://www.toysruschina.com/zh-cn/zuru-x-shot-excel-quick-slide-16darts-1120316.html'
  },
  'xshot-xshot-mk3': {
    zhCN: '3孔小火轮发射器', sourceTier: 'authorized-retail', sourceLabel: '玩具反斗城中国',
    sourceUrl: 'https://www.toysruschina.com/zh-cn/zuru-x-shot-b-s001-zuru-x-shot--mk-3-8-darts-open-boxbulk12piecesno-innerstd-color-1113552.html'
  },
  'xshot-xshot-blastercorn': {
    zhCN: '彩虹独角兽发射器', sourceTier: 'authorized-retail', sourceLabel: '玩具反斗城中国',
    sourceUrl: 'https://www.toysruschina.com/zh-cn/x-shot-blastercorn-series-1-unicorn-blaster-16darts-10037556.html', regionalProductCode: '36729'
  },
  'xshot-xshot-turbo-fire-2019': {
    zhCN: '涡轮发射器', sourceTier: 'authorized-retail', sourceLabel: '玩具反斗城中国',
    sourceUrl: 'https://www.toysruschina.com/zh-cn/zuru-x-shot-excel-turbo-fire-48darts---assorted-1069151.html', regionalProductCode: '36270'
  },
  'xshot-xshot-ranger-x8': {
    zhCN: '漫游者发射器', sourceTier: 'authorized-retail', sourceLabel: '玩具反斗城中国',
    sourceUrl: 'https://www.toysruschina.com/en-cn/x-shot-excel-ranger-x8-blaster-24-darts-10025474.html', regionalProductCode: '36674'
  }
};
