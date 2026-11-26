# 三品牌“型号—版本—地区”归并口径

更新日期：2026-09-17。

## 数据层级

1. **型号家族**：收藏完成度的主要单位，表示同一底层设计或有明确继承关系的产品族。
2. **版本**：配色、套装、联名、地区性能、零售品牌换名或结构修订。收藏和想收都可以绑定到具体版本。
3. **地区／渠道发行**：地区、零售商、产品编号和来源；证据不足时保留“地区待核”。

## 当前结果

| 品牌 | 型号家族 | 版本 | 默认是否显示 |
| --- | ---: | ---: | --- |
| NERF | 731 | 853 | 是 |
| Dart Zone / Prime Time Toys | 102 | 179 | 是 |
| ZURU XSHOT 泡沫弹体 | 64 | 155 | 是 |
| ZURU XSHOT Hyper Gel | 8 | 12 | 否，数据保留 |

默认软弹图鉴共 897 个型号家族、1,187 条版本；完整统一文件共 905 个型号家族、1,199 条版本。

## 归并规则

- 相同底层设计只改变颜色、包装、联名或附带配件时，归入同一型号家族并建立独立版本。
- 跨品牌换名只有在制造商、包装、说明书或可靠目录能支持关系时才合并。例如 Prime Time Toys 为 Adventure Force 生产的版本可以挂在对应 Dart Zone 家族下。
- 供弹、机构、弹体或尺寸发生实质变化时保留独立型号；明确重设计的同名代际可以作为 `redesign` 版本展示，但来源必须保留。
- NERF 的 Micro Shots、World's Smallest 等不同产品形态不并入原尺寸型号。
- XSHOT 的 Skins 图案、Royale、Ninja 和 FaZe 版进入版本层；Hyper Gel 以 `gel` 弹体单独标记。
- 中国大陆灰扳机、海外橙扳机和其他地区版本分别记录。澳大利亚灰扳机不能自动当作中国大陆版。
- `firstYear` 是当前来源能支持的最早发行年份；没有可靠年份时为未知，不用时间范围代替精确年份。

## 来源与置信度

- **高**：制造商当前商品页、说明书或官方目录直接支持。
- **中**：官方存档、主流零售商或多来源交叉支持。
- **低**：目前主要依赖社区历史索引，需继续核验包装、说明书或实物。

Dart Zone 和 XSHOT 的完整来源、归并示例与缺口分别见 `research/dartzone-catalog-research.md` 和 `research/xshot-catalog-research.md`。目录数量应表达为“当前已收录”，不能宣传成绝对历史总数。

## 数据文件

- 运行时统一目录：`miniprogram/data/unified-catalog.js`
- 生成脚本：`work/build-unified-catalog.js`
- Dart Zone 可审计 JSON：`research/dartzone-catalog-normalized.json`
- XSHOT 可审计 JSON：`research/xshot-catalog-normalized.json`

自动测试会验证型号/版本 ID 唯一、每个型号至少有一个版本、品牌计数、XSHOT Gel 默认排除，以及 NERF 旧 ID 保持可用。
