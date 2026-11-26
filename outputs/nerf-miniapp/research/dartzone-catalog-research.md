# Dart Zone / Prime Time Toys 历史发射器目录研究

核查日期：2026-09-17。

本轮输出是一份**尽可能完整、但不宣称穷尽历史**的可审计目录。机器可读结果见 [`dartzone-catalog-normalized.json`](./dartzone-catalog-normalized.json)。它收录 Prime Time Toys 制造、并以 Dart Zone、Adventure Force、Q-Factor、Air Zone 或 Stats Blast 销售的泡沫弹体发射器；Adventure Force 和 Air Zone 中由 Buzz Bee、ZURU、Lanard 等其他厂商制造的产品不在本文件中。

## 结果摘要

| 指标 | 数量 | 说明 |
|---|---:|---|
| 官方当前商品页 | 47 | Dart Zone 官方 Shopify `Blasters` 集合在核查时返回的记录数 |
| Nerf Wiki Prime Time Toys 制造商候选 | 100 | 社区制造商分类的当前 API 快照 |
| 落入本轮品牌范围的社区候选 | 96 | Dart Zone、Adventure Force、Air Zone、Stats Blast 或 BallistixOps 分类/品牌证据命中 |
| 归并后型号族 | **102** | 同结构跨品牌、配色、地区和套装归为一个型号族 |
| 版本/发行记录 | **179** | 包括品牌换名、地区版、配色、套装和结构修订 |
| 当前官方直接支持的型号族 | 35 | `confidence = high` |
| 有官方/官方存档线索的历史型号族 | 52 | `confidence = medium` |
| 目前只有社区候选证据的型号族 | 15 | `confidence = low`，应继续核验包装或零售存档 |

按当前证据，102 个型号族中有 35 个在官方当前目录中、24 个被社区资料明确标为停产、43 个只能标为“历史状态未知”。“不在官网当前集合中”没有被当作“已停产”的证据。

弹体范围为：58 个全长软弹型号族、24 个半长软弹型号族、8 个兼容全长与半长软弹的型号族、10 个泡沫圆弹型号族和 2 个泡沫箭型号族。

## 来源层级

### 1. 官方当前资料

- [Dart Zone 官方 Blasters 集合](https://dartzoneblasters.com/collections/blasters)
- [Dart Zone 官方集合 JSON](https://dartzoneblasters.com/collections/blasters/products.json?limit=250)
- 每个当前商品的 `https://dartzoneblasters.com/products/{handle}` 商品页；这些链接逐条写入 JSON。

官方集合是当前在售目录的主要依据。核查快照返回 47 个商品页，其中含颜色、套装、DIY 版本和同一型号的重复上架。归并后对应 35 个当前型号族。

### 2. 官方历史资料

- [Dart Zone 官方 About 时间线](https://dartzoneblasters.com/pages/about)：明确确认 2009 Air Zone Punisher、2010 Power Strike 48、2014 Scorpion、2016 Adventure Force、2019 MK-1、2020 Nexus Pro/Aeon Pro、2023 Nexus Pro X/Aeon Pro X、2025 Vector Pro 等节点。
- 社区页面中保存的 DartZoneBlasters.com、PrimeTimeToys.com、Walmart、Toys R Us 及 Wayback 官方商品链接。96 个范围内社区候选中，69 个页面至少带一个此类官方或官方存档链接；相关链接逐条保存在 `sourceUrls`。

旧官网没有公开、可一次下载的完整历史型号表，因此官方存档在本轮主要用于支持“这个名称/版本曾存在”，不能单独证明目录无遗漏。

### 3. 社区候选目录

- [Nerf Wiki：Prime Time Toys blasters](https://nerf.fandom.com/wiki/Category:Prime_Time_Toys_blasters)，通过其公开 MediaWiki API 完整读取当前 100 个直接成员。
- [Nerf Wiki：Dart Zone](https://nerf.fandom.com/wiki/Dart_Zone)，提供品牌历史与历史产品线索。
- [Nerf Wiki：Adventure Force](https://nerf.fandom.com/wiki/Adventure_Force)，把 Walmart 品牌下的产品按 Prime Time Toys、Buzz Bee、ZURU 分组；本轮只纳入 Prime Time Toys 组。
- [Nerf Wiki：Air Zone](https://nerf.fandom.com/wiki/Air_Zone)，明确说明 Air Zone/Stats Blast 混合转载多个制造商产品；本轮只保留同时落入 Prime Time Toys 制造商分类的候选。

社区资料用于扩大历史覆盖和识别换名关系，不作为“官方完整总数”。页面中的发售年、货号和停产状态可能缺失或滞后，因此 JSON 通过 `confidence` 区分证据强度。

## 归并规则

1. **同一底层设计跨品牌换名**归为同一型号族，每个销售名称成为独立 `version`。例如：
   - Air Zone Punisher、Dart Zone Gatling Blaster、Air Zone Quickfire Gatling Blaster → `Gatling Blaster`。
   - Dart Zone Scorpion、Scorpion Commander、Adventure Force Scorpion → `Scorpion Gatling Blaster`。
   - Adventure Force Accelerator、Dart Zone BallistixOps Velocity → `Accelerator / Velocity`。
   - Adventure Force Light Command、Dart Zone Titan → `Light Command / Titan`。
2. **只改变配色、零售地区、包装或附带配件**不新建型号族，记为 `colorway`、`regional-release` 或 `bundle`。
3. **供弹或机构发生实质变化**保留独立型号。比如 Stats Blast Destroyer XL 虽复用 Quickfire Sniper 外壳，但从弹匣供弹改为后膛装填，因此未强行合并。
4. `Blitzfire X2` 作为双包装归入 `Blitzfire`；`Buccaneer X2` 与海盗角色扮演套装归入 `Buccaneer`；当前三种 Outlaw、Venom Pro、Solo Pro 配色分别作为版本。
5. 版本层增加 `brand` 字段，用来把产品标签与零售商分开：Adventure Force 对应 Walmart，Air Zone/Stats Blast 对应 Toys R Us；Dart Zone 与 Q-Factor 保留品牌，但在证据不足时不猜零售商。

## 字段口径

- `id`：稳定的 Prime Time Toys 型号族 ID；不会因颜色或套装变化。
- `name`：归并后的型号族名称。
- `brand`：该型号族最早可辨认的销售品牌；跨品牌关系以 `versions[].brand` 为准。
- `series`：有证据时填写 Dart Zone Pro、Dart Zone Max、BallistixOps、Tactical Strike、Nitroshot、Retro-Shot 或 Q-Factor；缺证据为 `unclassified`。
- `ammo`：归一为全长软弹、半长软弹、两者兼容、泡沫圆弹或泡沫箭。
- `firstYear`：取当前证据能支持的最早年份；不是制造日期。缺可靠年份时为 `null`。
- `status`：官方当前目录存在即 `available`；社区明确停产为 `discontinued`；其余为 `historical-status-unknown`。
- `sourceUrls`：型号族全部来源链接。
- `versions`：品牌、换名、地区、颜色、套装或修订记录；`productCode` 缺证据时为 `null`。
- `confidence`：`high` 为当前官方商品页；`medium` 为有官方/官方存档线索的历史记录；`low` 为目前只有社区候选证据。

## 当前无法解决的缺口

1. `Cyclone X5`、`Destroyer XL`、`Scorpion Bow`、`Tornado X2` 目前没有足够可靠的首次发售年份，`firstYear` 保留为 `null`。
2. Air Zone 和 Stats Blast 是零售品牌，历史上混合了多个制造商。现有 Prime Time Toys 分类可避免明显误收，但老包装未注明或社区未分类的 Prime Time Toys 版本仍可能遗漏。
3. Adventure Force 同样包含多个制造商；本轮没有把品牌页上的 61 个总产品全部收入，只收制造商证据能回指 Prime Time Toys 的条目。
4. 当前官网 `published_at` 是商品页发布日期或迁移时间，不一定等于首次零售年份。没有更早证据的新型号只能采用官方页面的最早可验证年份。
5. 旧 Walmart、Target、Kmart、Toys R Us 地区页并未全部被网页存档；部分配色、地区、货号仍是 `unknown` 或 `null`。
6. 官网和社区都可能继续更新，因此 102 个型号族应理解为“本次证据集合下的可审计覆盖”，不能宣传为 Prime Time Toys 的历史绝对总数。

## 可复核文件

- `dartzone-current-products-raw.json`：47 条官方当前商品原始快照。
- `dartzone-wiki-raw.json`：100 个 Prime Time Toys 社区候选页面及页面源码、分类、货号和提取到的官方链接。
- `build-dartzone-normalized.js`：筛选、归并与字段标准化脚本。
- `dartzone-catalog-normalized.json`：最终 102 型号族 / 179 版本数据。

