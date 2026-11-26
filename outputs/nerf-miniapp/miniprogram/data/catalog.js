// Local research samples, not a complete product inventory. All variants are drafts.
// Chinese documentation does not establish a mainland-China retail variant.
// Mechanics describe a model generally; they do not verify regional performance.
const researchModels = [
  {
    "id": "shockwave",
    "name": "震荡波",
    "englishName": "Shockwave",
    "series": "精英 2.0",
    "summary": "从弹鼓前端装入软镖，往复握把上膛；中文说明书列出 15 镖弹鼓、逐次扣发。",
    "ammo": "NERF soft darts",
    "variants": [
      {
        "id": "shockwave-cn-doc",
        "name": "E9531 中文说明书资料（地区与配色待核实）",
        "region": null,
        "trigger": null,
        "year": null,
        "productCode": "E9531",
        "status": "draft",
        "ratingEligible": false,
        "images": []
      }
    ],
    "units": [
      {
        "id": "shockwave-main",
        "name": "震荡波 主发射器",
        "modes": [
          {
            "power": "manual",
            "priming": "pump",
            "feed": "cylinder",
            "loading": "front",
            "firing": "manual_trigger",
            "projectiles": "one",
            "ammo": "NERF soft darts",
            "features": [],
            "id": "standard",
            "name": "手动逐发"
          }
        ]
      }
    ],
    "sources": [
      {
        "title": "Hasbro 震荡波 E9531 中文说明书",
        "url": "https://assets-us-01.kc-usercontent.com/500e0a65-283d-00ef-33b2-7f1f20488fe2/f7116ad0-4b5e-4603-a23b-9ff76eb32605/E9531SA20_INST_NER_ELITE_2_SHOCKWAVE_RD_15_REV_FAR.pdf"
      }
    ]
  },
  {
    "id": "stryfe",
    "name": "Stryfe",
    "series": "N-Strike Elite",
    "summary": "装入可拆卸弹匣，启动电机后逐次扣动扳机发射。",
    "ammo": "Elite darts",
    "variants": [
      {
        "id": "stryfe-blue",
        "name": "Elite 蓝／白／橙配色（市场及扳机待确认）",
        "region": null,
        "trigger": null,
        "year": null,
        "productCode": "A0200",
        "status": "draft",
        "ratingEligible": false,
        "images": []
      },
      {
        "id": "stryfe-cq10",
        "name": "Stryfe CQ-10／E2341 配件套装",
        "region": null,
        "trigger": null,
        "year": null,
        "productCode": "E2341",
        "status": "draft",
        "ratingEligible": false,
        "images": []
      }
    ],
    "units": [
      {
        "id": "stryfe-main",
        "name": "Stryfe 主发射器",
        "modes": [
          {
            "power": "electric",
            "priming": "motor",
            "feed": "detachable_mag",
            "loading": "magazine",
            "firing": "semi_auto",
            "projectiles": "one",
            "ammo": "Elite darts",
            "features": [],
            "id": "standard",
            "name": "半自动逐发"
          }
        ]
      }
    ],
    "sources": [
      {
        "title": "Hasbro Stryfe 产品说明 A0200",
        "url": "https://instructions.hasbro.com/de-de/instruction/Nerf-n-strike-elite-stryfe-blaster"
      },
      {
        "title": "NER ELITE STRYFE CQ 10 — Hasbro instructions",
        "url": "https://instructions.hasbro.com/en-sg/instruction/ner-elite-stryfe-cq-10"
      }
    ]
  },
  {
    "id": "retaliator",
    "name": "Retaliator",
    "series": "N-Strike Elite",
    "summary": "可拆卸弹匣供弹，每发之间需要往复操作顶部滑套。",
    "ammo": "Elite darts",
    "variants": [
      {
        "id": "retaliator-us",
        "name": "美国橙扳机样本（2012 年作者对比记录）",
        "region": "US",
        "trigger": "orange",
        "year": null,
        "productCode": null,
        "status": "draft",
        "ratingEligible": false,
        "images": []
      },
      {
        "id": "retaliator-au",
        "name": "澳大利亚灰扳机样本（原始实测记录）",
        "region": "AU",
        "trigger": "grey",
        "year": null,
        "productCode": null,
        "status": "draft",
        "ratingEligible": false,
        "images": []
      }
    ],
    "units": [
      {
        "id": "retaliator-main",
        "name": "Retaliator 主发射器",
        "modes": [
          {
            "power": "manual",
            "priming": "slide",
            "feed": "detachable_mag",
            "loading": "magazine",
            "firing": "manual_trigger",
            "projectiles": "one",
            "ammo": "Elite darts",
            "features": [],
            "id": "standard",
            "name": "手动逐发"
          }
        ]
      }
    ],
    "sources": [
      {
        "title": "N-Strike Elite Retaliator: orange vs grey trigger",
        "url": "https://urbantaggers.blogspot.com/2012/10/n-strike-elite-retaliator-orange-vs.html"
      },
      {
        "title": "Nerf N-Strike Elite Retaliator — Hasbro instructions",
        "url": "https://instructions.hasbro.com/en-us/instruction/nerf-n-strike-elite-retaliator"
      },
      {
        "title": "Review: Nerf Elite Retaliator (15m Aus grey trigger)",
        "url": "https://blasterhub.com/2015/11/review-nerf-elite-retaliator-20m-aussie-grey-trigger/"
      },
      {
        "title": "Hasbro Retaliator 98696 说明书",
        "url": "https://www.hasbro.com/common/documents/dad2af6f1c4311ddbd0b0800200c9a66/6635AD415056900B1018A01D4631026E.pdf"
      }
    ]
  },
  {
    "id": "saturn",
    "name": "Saturn XX-1000",
    "series": "Rival Edge",
    "summary": "泵动握把上膛，支持逐发及 Slam-fire；后者仍需持续往复操作握把。",
    "ammo": "Rival rounds",
    "variants": [
      {
        "id": "saturn-us",
        "name": "Rival Edge／美国 Walmart 套装",
        "region": "US",
        "trigger": null,
        "year": 2020,
        "productCode": null,
        "status": "draft",
        "ratingEligible": false,
        "images": []
      }
    ],
    "units": [
      {
        "id": "saturn-main",
        "name": "Saturn XX-1000 主发射器",
        "modes": [
          {
            "power": "manual",
            "priming": "pump",
            "feed": "unknown",
            "loading": "unknown",
            "firing": "manual_trigger",
            "projectiles": "one",
            "ammo": "Rival rounds",
            "features": [],
            "id": "standard",
            "name": "逐发泵动"
          },
          {
            "power": "manual",
            "priming": "pump",
            "feed": "unknown",
            "loading": "unknown",
            "firing": "manual_trigger",
            "projectiles": "one",
            "ammo": "Rival rounds",
            "features": [
              "slam_fire"
            ],
            "id": "slam-fire",
            "name": "Slam-fire"
          }
        ]
      }
    ],
    "sources": [
      {
        "title": "NERF RIVAL 2020 PRODUCT DESCRIPTIONS",
        "url": "https://www.hasbro.com/common/documents/430E4F3F6BFD10148A8EF35124427085/55E18460B09C49D48B98111CFCFCB2F0.pdf"
      },
      {
        "title": "Nerf Rival Edge Saturn Review",
        "url": "https://blasterhub.com/2020/07/nerf-rival-edge-saturn-review/"
      },
      {
        "title": "Walmart Saturn 原商品详情（上次抽取含完整正文）",
        "url": "https://www.walmart.com/ip/743649584"
      }
    ]
  },
  {
    "id": "sprinter",
    "name": "Sprinter",
    "series": "N Series",
    "summary": "可拆卸 N1 弹匣；按住电机按钮启动，再扣发射扳机逐发发射。",
    "ammo": "N1 darts",
    "variants": [
      {
        "id": "sprinter",
        "name": "N Series／F8625（地区与配色待确认）",
        "region": null,
        "trigger": null,
        "year": null,
        "productCode": "F8625",
        "status": "draft",
        "ratingEligible": false,
        "images": []
      }
    ],
    "units": [
      {
        "id": "sprinter-main",
        "name": "Sprinter 主发射器",
        "modes": [
          {
            "power": "electric",
            "priming": "motor",
            "feed": "detachable_mag",
            "loading": "magazine",
            "firing": "semi_auto",
            "projectiles": "one",
            "ammo": "N1 darts",
            "features": [],
            "id": "standard",
            "name": "半自动逐发"
          }
        ]
      }
    ],
    "sources": [
      {
        "title": "Nerf N Series Sprinter — Hasbro instructions",
        "url": "https://instructions.hasbro.com/fr-ch/instruction/nerf-n-series-sprinter-motorized-blaster-16-nerf-n1-darts-compatible-only-with-nerf-n-series-blasters-8"
      },
      {
        "title": "Hasbro Sprinter F8625 说明书",
        "url": "https://instructions.hasbro.com/api/download/F8625_fr-ch_nerf-n-series-sprinter-motorized-blaster-16-nerf-n1-darts-compatible-only-with-nerf-n-series-blasters-8.pdf"
      }
    ]
  },
  {
    "id": "centurion",
    "name": "Centurion",
    "series": "N-Strike Elite",
    "summary": "Mega 弹匣供弹，逐发拉栓上膛。",
    "ammo": "Mega Whistler darts",
    "variants": [
      {
        "id": "centurion",
        "name": "A3700 标准套装（地区与配色待确认）",
        "region": null,
        "trigger": null,
        "year": null,
        "productCode": "A3700",
        "status": "draft",
        "ratingEligible": false,
        "images": []
      }
    ],
    "units": [
      {
        "id": "centurion-main",
        "name": "Centurion 主发射器",
        "modes": [
          {
            "power": "manual",
            "priming": "bolt",
            "feed": "detachable_mag",
            "loading": "magazine",
            "firing": "manual_trigger",
            "projectiles": "one",
            "ammo": "Mega Whistler darts",
            "features": [],
            "id": "standard",
            "name": "手动逐发"
          }
        ]
      }
    ],
    "sources": [
      {
        "title": "Nerf N-Strike Elite Centurion Blaster — Hasbro instructions",
        "url": "https://instructions.hasbro.com/en-us/instruction/nerf-n-strike-elite-centurion-blaster"
      },
      {
        "title": "Hasbro Centurion A3700 / A4487 说明书",
        "url": "https://www.hasbro.com/common/documents/dad2af6f1c4311ddbd0b0800200c9a66/135EE5BE50569047F58F94F15AF09758.pdf"
      }
    ]
  },
  {
    "id": "boom-dozer",
    "name": "Boom Dozer",
    "series": "Mega XL",
    "summary": "旋转弹鼓容纳 6 枚 Mega XL；泵动上膛后扣扳机射出 1 枚。",
    "ammo": "Mega XL darts",
    "variants": [
      {
        "id": "boom-dozer",
        "name": "Mega XL／F1591（地区与配色待确认）",
        "region": null,
        "trigger": null,
        "year": null,
        "productCode": "F1591",
        "status": "draft",
        "ratingEligible": false,
        "images": []
      }
    ],
    "units": [
      {
        "id": "boom-dozer-main",
        "name": "Boom Dozer 主发射器",
        "modes": [
          {
            "power": "manual",
            "priming": "pump",
            "feed": "cylinder",
            "loading": "unknown",
            "firing": "manual_trigger",
            "projectiles": "one",
            "ammo": "Mega XL darts",
            "features": [],
            "id": "standard",
            "name": "手动逐发"
          }
        ]
      }
    ],
    "sources": [
      {
        "title": "Hasbro Mega XL Boom Dozer F1591 说明",
        "url": "https://instructions.hasbro.com/fr-ch/instruction/nerf-mega-xl-boom-dozer"
      }
    ]
  },
  {
    "id": "sledgefire",
    "name": "Sledgefire",
    "series": "Zombie Strike",
    "summary": "中折装壳并上膛，每壳三镖齐射；下一轮需手动换壳。",
    "ammo": "Zombie Strike darts",
    "variants": [
      {
        "id": "sledgefire-play-sample",
        "name": "型号玩法资料（具体版本待核实）",
        "region": null,
        "trigger": null,
        "year": null,
        "productCode": "A4326",
        "status": "draft",
        "ratingEligible": false,
        "images": []
      }
    ],
    "units": [
      {
        "id": "sledgefire-main",
        "name": "Sledgefire 主发射器",
        "modes": [
          {
            "power": "manual",
            "priming": "break",
            "feed": "shell_chamber",
            "loading": "breech_shell",
            "firing": "manual_trigger",
            "projectiles": "three",
            "ammo": "Zombie Strike darts",
            "features": [
              "shells",
              "multi_shot"
            ],
            "id": "standard",
            "name": "三镖齐射"
          }
        ]
      }
    ],
    "sources": [
      {
        "title": "Hasbro Sledgefire 官方产品说明：三镖弹壳与中折装填",
        "url": "https://instructions.hasbro.com/en-gb/instruction/nerf-zombie-strike-sledgefire-blaster"
      },
      {
        "title": "Hasbro Sledgefire 官方说明：同时射三镖",
        "url": "https://instructions.hasbro.com/fr-ca/instruction/nerf-zombiestrike-foudroyeur-sledgefire"
      },
      {
        "title": "Foam From Above 实物评测：中折上膛与后装弹壳",
        "url": "https://foamfromabove.blog/2013/07/29/nerf-zombiestrike-sledgefire-review/"
      }
    ]
  },
  {
    "id": "barrel-break",
    "name": "Barrel Break IX-2",
    "series": "N-Strike",
    "summary": "双管中折装填，扳机行程可选单镖或双镖；没有弹壳或供弹弹匣。",
    "ammo": "Whistler darts",
    "variants": [
      {
        "id": "barrel-break-play-sample",
        "name": "型号玩法资料（具体版本待核实）",
        "region": null,
        "trigger": null,
        "year": null,
        "productCode": null,
        "status": "draft",
        "ratingEligible": false,
        "images": []
      }
    ],
    "units": [
      {
        "id": "barrel-break-main",
        "name": "Barrel Break IX-2 主发射器",
        "modes": [
          {
            "power": "manual",
            "priming": "break",
            "feed": "direct_barrels",
            "loading": "breech_direct",
            "firing": "manual_trigger",
            "projectiles": "one",
            "ammo": "Whistler darts",
            "features": [
              "double_barrel"
            ],
            "id": "single",
            "name": "单镖发射"
          },
          {
            "power": "manual",
            "priming": "break",
            "feed": "direct_barrels",
            "loading": "breech_direct",
            "firing": "manual_trigger",
            "projectiles": "two",
            "ammo": "Whistler darts",
            "features": [
              "double_barrel",
              "multi_shot"
            ],
            "id": "double",
            "name": "双镖齐射"
          }
        ]
      }
    ],
    "sources": [
      {
        "title": "Hasbro 授权 The Ultimate NERF Blaster Book，第 49 页",
        "url": "https://mail.powerhousearena.com/pow/POW%21%20PDFs/NERF.pdf"
      },
      {
        "title": "SG Nerf Barrel Break 实物评测与原操作说明照片",
        "url": "https://sgnerf.blogspot.com/2010/07/nerf-barrel-break-ix-2-review.html"
      }
    ]
  },
  {
    "id": "rough-cut",
    "name": "Rough Cut 2x4",
    "series": "N-Strike Elite",
    "summary": "八孔前装、手动泵动；可单镖或双镖，也可按住扳机反复泵动。",
    "ammo": "Elite darts",
    "variants": [
      {
        "id": "rough-cut-play-sample",
        "name": "型号玩法资料（具体版本待核实）",
        "region": null,
        "trigger": null,
        "year": null,
        "productCode": "A1691",
        "status": "draft",
        "ratingEligible": false,
        "images": []
      }
    ],
    "units": [
      {
        "id": "rough-cut-main",
        "name": "Rough Cut 2x4 主发射器",
        "modes": [
          {
            "power": "manual",
            "priming": "pump",
            "feed": "direct_barrels",
            "loading": "front",
            "firing": "manual_trigger",
            "projectiles": "one",
            "ammo": "Elite darts",
            "features": [],
            "id": "single",
            "name": "单镖发射"
          },
          {
            "power": "manual",
            "priming": "pump",
            "feed": "direct_barrels",
            "loading": "front",
            "firing": "manual_trigger",
            "projectiles": "two",
            "ammo": "Elite darts",
            "features": [
              "multi_shot"
            ],
            "id": "double",
            "name": "双镖齐射"
          },
          {
            "power": "manual",
            "priming": "pump",
            "feed": "direct_barrels",
            "loading": "front",
            "firing": "manual_trigger",
            "projectiles": "two",
            "ammo": "Elite darts",
            "features": [
              "slam_fire",
              "multi_shot"
            ],
            "id": "slam-fire",
            "name": "双镖 Slam-fire"
          }
        ]
      }
    ],
    "sources": [
      {
        "title": "Hasbro Rough Cut 2x4 官方说明",
        "url": "https://instructions.hasbro.com/en-sg/instruction/nerf-n-strike-elite-rough-cut-2x4-blaster"
      },
      {
        "title": "Hasbro Rough Cut 官方说明：前装及三种操作方式",
        "url": "https://instructions.hasbro.com/de-de/instruction/nerf-n-strike-elite-rough-cut"
      },
      {
        "title": "Hasbro 授权 The Ultimate NERF Blaster Book，第 51 页",
        "url": "https://mail.powerhousearena.com/pow/POW%21%20PDFs/NERF.pdf"
      }
    ]
  },
  {
    "id": "trilogy",
    "name": "Trilogy DS-15",
    "series": "N-Strike Elite",
    "summary": "泵动三镖齐射，射后拉握把退壳；一次装一壳，下一壳手动放入。",
    "ammo": "Elite darts",
    "variants": [
      {
        "id": "trilogy-play-sample",
        "name": "型号玩法资料（具体版本待核实）",
        "region": null,
        "trigger": null,
        "year": null,
        "productCode": "E2853",
        "status": "draft",
        "ratingEligible": false,
        "images": []
      }
    ],
    "units": [
      {
        "id": "trilogy-main",
        "name": "Trilogy DS-15 主发射器",
        "modes": [
          {
            "power": "manual",
            "priming": "pump",
            "feed": "shell_chamber",
            "loading": "breech_shell",
            "firing": "manual_trigger",
            "projectiles": "three",
            "ammo": "Elite darts",
            "features": [
              "shells",
              "ejection",
              "multi_shot"
            ],
            "id": "standard",
            "name": "三镖齐射"
          }
        ]
      }
    ],
    "sources": [
      {
        "title": "Hasbro Trilogy DS-15 官方说明",
        "url": "https://instructions.hasbro.com/en-us/instruction/Trilogy-DS-15-Nerf-N-Strike-Elite-Toy-Blaster"
      },
      {
        "title": "Hasbro Trilogy DS-15 官方操作手册，第 2 页",
        "url": "https://instructions.hasbro.com/api/download/E2853_en-us_Trilogy-DS-15-Nerf-N-Strike-Elite-Toy-Blaster.pdf"
      }
    ]
  },
  {
    "id": "fortnite-ts",
    "name": "Fortnite TS",
    "series": "Fortnite",
    "summary": "内置四镖供弹仓，手动泵动，每次一枚 Mega 镖；枪托另有备弹位。",
    "ammo": "Mega darts",
    "variants": [
      {
        "id": "fortnite-ts-play-sample",
        "name": "型号玩法资料（具体版本待核实）",
        "region": null,
        "trigger": null,
        "year": null,
        "productCode": "E6159",
        "status": "draft",
        "ratingEligible": false,
        "images": []
      }
    ],
    "units": [
      {
        "id": "fortnite-ts-main",
        "name": "Fortnite TS 主发射器",
        "modes": [
          {
            "power": "manual",
            "priming": "pump",
            "feed": "integral_mag",
            "loading": "unknown",
            "firing": "manual_trigger",
            "projectiles": "one",
            "ammo": "Mega darts",
            "features": [],
            "id": "standard",
            "name": "手动逐发"
          }
        ]
      }
    ],
    "sources": [
      {
        "title": "Hasbro Fortnite TS 官方说明：手动泵动与内置四镖仓",
        "url": "https://instructions.hasbro.com/en-us/instruction/Nerf-Fortnite-TS-Blaster"
      }
    ]
  }
];

const facets = [
  {
    "key": "series",
    "label": "系列",
    "options": [
      {
        "value": "",
        "label": "全部"
      },
      {
        "value": "精英 2.0",
        "label": "精英 2.0"
      },
      {
        "value": "N-Strike Elite",
        "label": "N-Strike Elite"
      },
      {
        "value": "Rival Edge",
        "label": "Rival Edge"
      },
      {
        "value": "N Series",
        "label": "N Series"
      },
      {
        "value": "Mega XL",
        "label": "Mega XL"
      },
      {
        "value": "Zombie Strike",
        "label": "Zombie Strike"
      },
      {
        "value": "N-Strike",
        "label": "N-Strike"
      },
      {
        "value": "Fortnite",
        "label": "Fortnite"
      }
    ]
  },
  {
    "key": "ammo",
    "label": "弹种",
    "options": [
      {
        "value": "",
        "label": "全部"
      },
      {
        "value": "NERF soft darts",
        "label": "软镖（具体适配待核）"
      },
      {
        "value": "Elite darts",
        "label": "Elite 软镖"
      },
      {
        "value": "N1 darts",
        "label": "N1 软镖"
      },
      {
        "value": "Rival rounds",
        "label": "Rival 球弹"
      },
      {
        "value": "Mega Whistler darts",
        "label": "Mega 啸叫软镖"
      },
      {
        "value": "Mega darts",
        "label": "Mega 软镖"
      },
      {
        "value": "Mega XL darts",
        "label": "Mega XL 软镖"
      },
      {
        "value": "Zombie Strike darts",
        "label": "Zombie Strike 软镖"
      },
      {
        "value": "Whistler darts",
        "label": "Whistler 啸叫软镖"
      }
    ]
  },
  {
    "key": "power",
    "label": "动力",
    "options": [
      {
        "value": "",
        "label": "全部"
      },
      {
        "value": "manual",
        "label": "手动"
      },
      {
        "value": "electric",
        "label": "电动"
      },
      {
        "value": "unknown",
        "label": "待核实"
      }
    ]
  },
  {
    "key": "priming",
    "label": "上膛与储能",
    "options": [
      {
        "value": "",
        "label": "全部"
      },
      {
        "value": "pump",
        "label": "泵动"
      },
      {
        "value": "slide",
        "label": "顶部滑套"
      },
      {
        "value": "bolt",
        "label": "拉栓"
      },
      {
        "value": "break",
        "label": "中折"
      },
      {
        "value": "hammer",
        "label": "击锤"
      },
      {
        "value": "lever",
        "label": "杠杆"
      },
      {
        "value": "pull_handle",
        "label": "拉杆"
      },
      {
        "value": "trigger_prime",
        "label": "扳机兼上膛"
      },
      {
        "value": "bow_draw",
        "label": "直接拉弦"
      },
      {
        "value": "air_pump",
        "label": "多次打气储能"
      },
      {
        "value": "motor",
        "label": "无需逐发手动上膛"
      },
      {
        "value": "other",
        "label": "其他动作"
      },
      {
        "value": "unknown",
        "label": "待核实"
      }
    ]
  },
  {
    "key": "feed",
    "label": "供弹结构",
    "options": [
      {
        "value": "",
        "label": "全部"
      },
      {
        "value": "detachable_mag",
        "label": "可拆卸弹匣"
      },
      {
        "value": "integral_mag",
        "label": "内置弹仓"
      },
      {
        "value": "cylinder",
        "label": "旋转弹巢／固定弹鼓"
      },
      {
        "value": "direct_barrels",
        "label": "固定发射管"
      },
      {
        "value": "shell_chamber",
        "label": "单壳弹膛"
      },
      {
        "value": "indexing_clip",
        "label": "索引式弹条"
      },
      {
        "value": "belt",
        "label": "弹链"
      },
      {
        "value": "hopper",
        "label": "料斗"
      },
      {
        "value": "other",
        "label": "其他结构"
      },
      {
        "value": "unknown",
        "label": "待核实"
      }
    ]
  },
  {
    "key": "loading",
    "label": "装填方式",
    "options": [
      {
        "value": "",
        "label": "全部"
      },
      {
        "value": "front",
        "label": "前装软弹"
      },
      {
        "value": "magazine",
        "label": "装填／更换弹匣"
      },
      {
        "value": "breech_shell",
        "label": "开膛装弹壳"
      },
      {
        "value": "breech_direct",
        "label": "开膛直接填弹"
      },
      {
        "value": "loading_port",
        "label": "装填口逐枚填弹"
      },
      {
        "value": "bulk",
        "label": "打开料斗批量加弹"
      },
      {
        "value": "belt_load",
        "label": "装填／安装弹链"
      },
      {
        "value": "other",
        "label": "其他装填"
      },
      {
        "value": "unknown",
        "label": "待核实"
      }
    ]
  },
  {
    "key": "firing",
    "label": "发射循环",
    "options": [
      {
        "value": "",
        "label": "全部"
      },
      {
        "value": "manual_trigger",
        "label": "手动上膛后发射"
      },
      {
        "value": "semi_auto",
        "label": "半自动逐发"
      },
      {
        "value": "full_auto",
        "label": "自动连发"
      },
      {
        "value": "burst",
        "label": "定长连发"
      },
      {
        "value": "trigger_prime",
        "label": "扳机兼上膛击发"
      },
      {
        "value": "direct_release",
        "label": "直接释放／推动发射"
      },
      {
        "value": "other",
        "label": "其他方式"
      },
      {
        "value": "unknown",
        "label": "待核实"
      }
    ]
  },
  {
    "key": "projectiles",
    "label": "单次射出",
    "options": [
      {
        "value": "",
        "label": "全部"
      },
      {
        "value": "one",
        "label": "单枚"
      },
      {
        "value": "two",
        "label": "双枚齐射"
      },
      {
        "value": "three",
        "label": "三枚齐射"
      },
      {
        "value": "unknown",
        "label": "待核实"
      }
    ]
  },
  {
    "key": "features",
    "label": "玩法特点",
    "options": [
      {
        "value": "slam_fire",
        "label": "Slam-fire（需反复上膛）"
      },
      {
        "value": "multi_shot",
        "label": "多枚齐射"
      },
      {
        "value": "double_barrel",
        "label": "双管"
      },
      {
        "value": "shells",
        "label": "使用弹壳"
      },
      {
        "value": "ejection",
        "label": "抛壳"
      }
    ]
  },
  {
    "key": "region",
    "label": "销售地区",
    "options": [
      {
        "value": "",
        "label": "全部"
      },
      {
        "value": "CN",
        "label": "中国大陆"
      },
      {
        "value": "US",
        "label": "美国资料"
      },
      {
        "value": "AU",
        "label": "澳大利亚资料"
      },
      {
        "value": "unknown",
        "label": "地区待确认"
      }
    ]
  },
  {
    "key": "trigger",
    "label": "扳机颜色",
    "options": [
      {
        "value": "",
        "label": "全部"
      },
      {
        "value": "orange",
        "label": "橙扳机"
      },
      {
        "value": "grey",
        "label": "灰扳机"
      },
      {
        "value": "unknown",
        "label": "颜色待确认"
      }
    ]
  },
  {
    "key": "year",
    "label": "发行年份",
    "options": [
      {
        "value": "",
        "label": "全部"
      },
      {
        "value": "before2010",
        "label": "2010 年前"
      },
      {
        "value": "2010s",
        "label": "2010—2019"
      },
      {
        "value": "2020s",
        "label": "2020 年起"
      },
      {
        "value": "unknown",
        "label": "待核实"
      }
    ]
  }
];

const releaseYears = require('./release-years');
const models = researchModels.concat(require('./expanded-models')).map(model => Object.assign({}, model, {
  releaseYear: releaseYears[model.id] || null
}));
const linkedResearchModels = researchModels.map(model => models.find(item => item.id === model.id));
facets.find(f => f.key === 'series').options = [{value:'',label:'全部'}].concat(Array.from(new Set(models.map(m=>m.series))).map(value=>({value,label:value})));
const ammoFacet=facets.find(f=>f.key==='ammo');
const extraAmmo={'Nerf missiles':'NERF 泡棉导弹','Rival Accu-Rounds':'Rival Accu-Rounds 球弹'};
Object.keys(extraAmmo).forEach(value=>{if(!ammoFacet.options.some(o=>o.value===value))ammoFacet.options.push({value,label:extraAmmo[value]});});

function getModel(id) { return models.find(function (model) { return model.id === id; }) || null; }

module.exports = { models, researchModels: linkedResearchModels, facets, getModel };
