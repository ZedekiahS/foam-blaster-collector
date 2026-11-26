# ZURU XSHOT 历史发射器目录：归并方法与覆盖说明

核查日期：2026-09-17。

本报告配套数据文件：`work/xshot-catalog-normalized.json`。它是一个可继续补充的“已审计下限”，不是“XSHOT 历史上绝对完整”的声明。

## 结论

上一轮的 **63** 不是完整数量，也不应继续作为 XSHOT 总量。它只是当时官网系列页中前端展示条目的计数，混有版本、配色和套装，同时漏掉官网尚未更新的零售新品。

本轮采用三层证据后，得到以下可复核口径：

| 口径 | 数量 | 解释 |
|---|---:|---|
| ZURU 当前官网的唯一发射器标题 | 56 | 21 Excel + 6 Skins + 9 Insanity + 3 HorrorFire + 3 Pro + 8 Hyper Gel + 2 Chaos + 2 Dino Attack + 2 Blastercorn |
| 当前官网标题归并后的型号族 | 55 | 官网同时列出普通与发光版 Hyper Gel Gatling，按一个结构族、两个版本归并 |
| 主要零售商补充的当前名称/代际 | 5 | Pro Thrasher、Longshot 2.0、Pro Break Barrel、Hyper Gel Havoc、Micro 2.0；其中 3 个是新增型号族，2 个是现有族的新代际 |
| 当前可证实的名称/代际下限 | 61 | 56 个官网标题 + 5 个零售补充；不是历史总数 |
| 当前归并型号族下限 | 58 | 55 个官网归并型号族 + 3 个零售商新增型号族 |
| 本 JSON 的历史归并型号族 | 72 | 59 泡沫镖、3 泡沫箭、2 Chaos 圆弹、8 Hyper Gel |
| 本 JSON 的版本记录 | 167 | 包括系列版、配色、Skins 图案组、Ninja/Royale/FaZe 版、零售商换牌和套装；仍不是 SKU 全量 |

小程序的“软弹图鉴”默认可直接使用 `projectileKind in ["foam-dart", "foam-round"]`，目前会得到 **61 个历史归并型号族**。`foam-arrow` 是为了保存 XSHOT 的弓箭历史而单独标注；`gel` 默认排除，但数据完整保留。

如果把 Max Attack、Vigilante、Xcess、Hawk Eye 等明确重设计代际拆成独立顶层记录，而不是放入同一族的 `versions`，同一批证据大约会得到 **76–79 个基础名称/主要代际**。两种数字回答的是不同问题：本 JSON 选择“收藏时先看型号族、再看版本”的结构，因此使用 72 个较宽的型号族。

## 当前官网逐系列核对

以下均为 ZURU 一方当前公开页面；页面存在只能证明核查日仍在官方目录中，不能证明每个国家仍有现货。

| 系列 | 唯一发射器标题 | 归并处理 | 官方来源 |
|---|---:|---|---|
| Excel | 21 | 每个标题保留为型号；Ejector Shell 为 2026 新增，Caliber、Ranger X8 为 2024 条目 | [ZURU Excel](https://zurutoys.com/brands/xshot/excel/) |
| Skins | 6 | Menace、Flux、Griefer、Dread、Last Stand、Lock；图案属于版本 | [ZURU Skins](https://zurutoys.com/brands/xshot/skins/) |
| Insanity | 9 | 包含 2026 的 Dartstorm、Blitz-Hammer | [ZURU Insanity](https://zurutoys.com/brands/xshot/insanity/) |
| Insanity HorrorFire | 3 | Dread Hammer、Doomsday、Reaper X | [ZURU HorrorFire](https://zurutoys.com/brands/xshot/horrorfire/) |
| Pro Series | 3 | Piston Pump AEB、Fury-X、Longshot | [ZURU Pro Series](https://zurutoys.com/brands/xshot/pro-series/) |
| Hyper Gel | 8 个标题 / 7 个族 | 普通 Gatling 与 Glow Gatling 归为一个型号族、两个性能/地区版本 | [ZURU Hyper Gel](https://zurutoys.com/brands/xshot/hyper-gel/) |
| Chaos | 2 | Orbit、Meteor；Royale 和 FaZe 为版本 | [ZURU Chaos](https://zurutoys.com/brands/xshot/chaos/) |
| Dino Attack | 2 | Claw Hunter、Dino Striker | [ZURU Dino Attack](https://zurutoys.com/brands/x-shot/dino-attack/) |
| Blastercorn | 2 | Blastercorn 白/紫和双包装归为一个族；Big Rizz 独立 | [ZURU Blastercorn](https://zurutoys.com/brands/xshot/blastercorn/) |

Role Play 页面中的不发射道具、声光剑、面罩和其他配件不进入目录。

## 官网尚未覆盖的 2026 零售新品

ZURU 当前页面明显落后于零售商上新，因此不能只抓官网：

- [Walmart：Pro Series Motorized Thrasher](https://www.walmart.com/ip/18893214387)——独立型号族。
- [Target：Pro Series Longshot 2.0](https://www.target.com/p/-/A-95006138)——放在 Longshot 族内作为新代际，暂不重复计为新族。
- [Target：Pro Series Break Barrel](https://www.target.com/p/-/A-1006432822)——独立型号族。
- [Target：Hyper Gel Motorized Havoc](https://www.target.com/p/-/A-95006139)——独立型号族，不能因双供弹概念与 Trace Fire 相似就归并。
- [Target：Micro 2.0](https://www.target.com/p/-/A-94882653)——暂放在 Micro 族内，外壳/模具关系仍需实物或说明书对照。

这些记录使用 `status: "current-retailer"` 或版本类型 `retailer-named-generation`，明确区别于官网当前页确认。

## 历史资料与归并方法

### 证据等级

1. **A级：第一方。** ZURU 当前系列页、XSHOT 官方视频、ZURU 的符合性声明/产品代码文件。用于确认当前名称、系列、弹种、主要功能和部分产品代码。
2. **B级：零售商和产品文件。** Target、Walmart、Argos 等主流零售商及产品说明书。用于补充官网滞后的新品、地区性能版、包装数量和 SKU。
3. **C级：社区历史索引。** Nerf Wiki 的 [X-Shot 品牌页](https://nerf.fandom.com/wiki/X-Shot)、[81 条发射器分类页](https://nerf.fandom.com/wiki/Category%3AX-Shot_blasters) 与各型号页。用于建立 2011 年起的年代顺序和改名关系；不把社区条目数当产品总数。

### 归并规则

- 同一结构的系列重涂或改名放入 `versions`。例如 Ninja Justice = Regenerator、No Rez = Fury 4、Quick Scope = Hawk Eye、Stealth = Micro、Turbo Strike = 2019 Turbo Fire。
- Regenerator 当前拆为 2017 首发、2019 Ninja Justice 联名配色和后续白色系配色。现有证据未证明其中任何一条是独立中国大陆性能版，因此发行市场保留待核，不再使用 `global` 作为界面标签。
- Royale 版和 FaZe 版是版本。Chaos Ragequit = Orbit；Respawn = Meteor。
- Girl/Pink、Zombie、旧 Excel 的主题色作为版本。Artemis/Angel Fire 放在 Stalker 族，Pink Series Mini 放在 Micro 族。
- 明确的后继或明显换壳保留独立族。Skins Menace、Flux、Dread、Griefer不会仅因继承 Micro/Recoil/Xcess/Reflex 6 的功能关系就被合并。
- 明确重设计但名称连续的产品，在本 JSON 中放到同一广义型号族的 `versions`，例如 Vigilante 2012/2018、Xcess 2012/2018、Max Attack 2016/2018。应用可以按 `type: "redesign"` 单独展示。
- 同一包装中的多把发射器不产生新型号族，记录成 `type: "bundle"` 或 `bundle-group`。
- Air Zone、Adventure Force、Playtive 等由 ZURU 结构换牌的版本，留在相应 XSHOT 族下，并记录 `retailer` 和地区；它们不增加 XSHOT 本牌型号族计数。

## 重要历史线索

社区索引可复核的早期主线为：

- 2011：Dual、Sidewinder、Stealth、Thundershot、第一代 Turbo-Fire。
- 2012：Stalker、第一代 Vigilante、第一代 Xcess。
- 2013：Micro，以及 Excel、Zombie、Girl/Pink 主题版；Scope 是后来 Hawk Eye 族的前身。
- 2015–2018：Bug Attack、Hurricane、Reflex Revolver TK-6、Barrel Breaker TK-3、Max Attack、Regenerator、Turbo Advance，以及 2018 年大批重设计。
- 2019–2022：第二代 Turbo Fire、Ninja、Chaos、Dino Attack、Royale、FaZe、Skins。
- 2023–2026：Insanity、Pro、Hyper Gel、HorrorFire、Blastercorn，以及 2026 零售商先行的新 Pro/Hyper Gel 产品。

Bug Attack 本轮补入六个有证据的发射器：Rapid Fire、Eliminator、Predator TK-3、Bug Blaster Bow/Attack Bow、Crossbow、Swarm Seeker。2015 官方宣传可以确认 Rapid Fire 与 Eliminator 的首发背景；Predator TK-3 目前只找到 [Target Australia 零售证据](https://www.target.com.au/p/x-shot-bug-attack-tk-3-predator-blaster-by-zuru/60509024)，与 Barrel Breaker TK-3 是否同模仍未解决，因此标成低置信度独立族。

## Skins 处理

官网确认六个底层型号，但没有在一个稳定表格中公开所有图案与地区组合。JSON 记录了目前能由官网和社区交叉到的图案组，例如：

- Menace：Alpha Zone、Apocalypse、Beast Out、Camo、Defence Form、Game Over、Scream、Spray Tag、Sonic。
- Dread：Alpha Zone、Boom、Camo、Defence Form、Elektro、K.O.、Malice、Sketch、Sonic、Warzone。
- Griefer：Apocalypse、Beast Out、Camo、Game Over、Graffiti、Shark Thrasher。
- Last Stand：Apocalypse、Beast Mode、Defence Form、Dragon、Enigma、FaZe Clan、Graffiti、Game Over、Specter。
- Flux：普通图案以及 Sonic、Poppy Playtime 等授权设计。

这些使用 `type: "skin-group"`，不将每张印花误算成一把新枪。图案—地区—零售商矩阵仍不完整。

## Hyper Gel 的地区性能版

Hyper Gel 保留在同一文件，但全部设置 `projectileKind: "gel"`，默认软弹页面可以排除。

需要特别注意地区性能差异：HPG-700 和 Gatling 可见低速与高速包装，不能只用同名判断为完全相同版本。例如 HPG-700 的 ZURU 产品代码 **36620** 同时出现 200 FPS/20,000 弹包装和英国零售的低速/3,500 弹包装；Gatling 官网同时描述 70 FPS 普通版与 200 FPS 发光版。JSON 将这些拆成版本，而不是两个型号族。

ZURU 的 [Hyper Gel Series 1 符合性声明](https://patents.zuru.com/wp-content/uploads/2025/11/EC-DECLARATION-OF-CONFORMITY.pdf) 可确认 36620、36621、36622 这一组产品代码；零售与说明书分别将其对应到 HPG-700、Trace Fire、Clutch。

## 覆盖缺口

当前仍有以下未决问题，因此不能标“完整”：

1. 旧版 ZURU 官方站和历年 PDF 目录没有形成可稳定枚举的公开档案；2011–2015 的地区独占和短期套装风险最高。
2. ZURU 当前页落后于 2026 零售上新。后续每次更新都应同时核对官网、Target/Walmart 等主渠道。
3. Predator TK-3 与 Barrel Breaker TK-3、Micro 2.0 与旧 Micro、旧 Scope 与 Hawk Eye 2018 的具体模具关系需要实物照片或说明书对照。
4. Skins 图案、授权期、地区和套装矩阵不完整；JSON 中的图案组是有证据的下限。
5. 很多旧型号没有可核验的产品代码，保持 `null`，没有猜测补值。
6. `status: "current"` 表示 2026-09-17 仍出现在 ZURU 当前目录，不代表全球所有市场都有库存；`historical` 也不等于所有地区已经停售。

## 对小程序的直接建议

- 首页品牌入口选中 XSHOT 后，目录索引只需要加载每个族的 `id/name/series/projectileKind/status`；72 条族记录对 JSON 没有性能压力。
- 详情页再读取 `versions` 与 `sourceUrls`。本文件 68 KB 左右，远小于一张常规产品图。
- 收藏和想收记录应绑定 `version.id`，这样同一个型号的 Ninja、Royale、Skins、地区低速版或套装不会互相覆盖。
- UI 上的数量应显示“已收录 72 个归并型号族 / 167 条版本记录（持续补充）”，不要显示“XSHOT 一共只有 72 把”。
