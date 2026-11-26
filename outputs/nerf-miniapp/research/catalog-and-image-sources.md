# NERF 目录与图片来源调研

核查日期：2026-09-16。目标是把当前 44 个精选型号扩成可浏览的历史目录，同时不把社区页面数误报成“枪械数量”，也不把网上可见图片误报成可转载图片。

## 结论

- **官方图片并不少。** Hasbro 的[说明书库](https://instructions.hasbro.com/en-us)为不少新旧产品保留产品名、货号、说明书、产品信息和页面图片；[Newsroom Media Library](https://newsroom.hasbro.com/media-library)与年度 lookbook 还提供新品资料和部分高分辨率图片。它们适合确认产品身份，但不构成一份完整的历史总表。
- **“官方来源”不等于“可在小程序公开转载”。** Hasbro 现行[使用条款](https://docs.hasbro.com/en-us/legal/terms)只授予个人、有限、可撤销、非商业的服务访问和使用许可，并保留图像等知识产权、限制复制和自动抓取。Newsroom 页脚也声明图文受版权和商标保护。因此官方图可作身份核验和本地开发参考；公开小程序封面应继续标为 `rights_pending`，除非得到明确许可或资产自身附有可复用条款。
- **873 是 Nerf Wiki 当前分类的来源页面数，不是 873 把唯一枪。** 它适合做“候选目录”，不能直接做“已核实型号总数”。最稳妥的产品结构是：`来源条目 → 型号 → 版本 → 地区/包装/货号发行配置`。
- **缺官方图时可以搜全网，但搜索只负责发现。** 最可直接采用的替代图依次是：自摄或用户明确授权照片、Wikimedia Commons 上逐文件确认的公有领域/CC 图片、经原始页面复核许可的 Openverse/Flickr 图片。零售商图、社交媒体图、搜索缩略图和多数 Nerf Wiki 图片不能因为“非商业”就直接收录。

## 873 个来源页面实际包含什么

本地采集记录见 [`work/nerf-wiki-category-info.json`](../../../work/nerf-wiki-category-info.json) 与 [`work/nerf-wiki-entries.json`](../../../work/nerf-wiki-entries.json)。采集入口是 [Category:Nerf blasters](https://nerf.fandom.com/wiki/Category:Nerf_blasters)，分类 API 当时返回 873 页、0 个子分类；873 个 `page_id` 唯一，说明它们是 873 个不同 Wiki 页面，但没有证明它们是 873 个独立产品实体。

对这 873 页做只读统计后，可见以下混合情况。各分类会重叠，不能相加或直接从 873 中相减。

| 现象 | 本地快照数量 | 含义 |
| --- | ---: | --- |
| 标题带括号 | 166 | 包括配色、系列、联名、年份、Micro Shots、World's Smallest 等；有的是版本，有的是不同尺寸/结构产品，不能统一去括号合并。 |
| 粗略去括号后的同名簇 | 82 簇、涉及 218 页 | 只证明重复命名/版本很多，不是安全的去重结果。例如 Apollo、Barricade、Maverick 各有多页；Micro Shots 通常不应并成原尺寸版本。 |
| 社区分类为 re-release | 65 | 可能是再版、换系列或不同发行配置，需要货号、外观和官方资料再判断。 |
| Micro Shots | 29 | 是独立小型产品线，外形借鉴原型不代表同一型号。 |
| 可发射附件 | 8 | 如 Blaster Stock、Mediator Barrel；可浏览，但应标 `firing_accessory`，不要悄悄混入普通主武器数量。 |
| 水类混合产品 | 8 | 部分同时发射泡棉弹，不能只看 `Water blasters` 标签排除。 |
| 激光/红外设备 | 4 | AlphaPoint、DeltaBurst、Laser Strike Blaster、Phoenix LTX Tagger 不属于实体泡棉弹主目录。 |
| GelFire | 6 | 属 NERF 品牌发射器，但不是当前泡棉弹范围；可单列“凝胶弹”频道。 |
| `Status=Cancelled` / `Unreleased` | 8 / 3 | 是社区字段，应进档案候选，不进入正式发售完成度分母，直到一手来源复核。另有 2 页没有状态。 |

因此 873 页中既有真实独立型号，也有配色/联名版、跨系列再版、缩小复刻、附件、混合弹种、非实体弹产品和未发售候选。现有 44 个精选型号可以继续是“已核实富卡片”；873 页应先作为“社区候选目录”开放浏览。

## 建议的目录来源栈

没有发现一份由 Hasbro 声明为“历年全部 NERF 发射器”的公开总表。要尽量完整，需要把多种来源分层使用。

| 优先级 | 来源 | 最适合确认 | 边界 |
| --- | --- | --- | --- |
| 1 | [Hasbro Product Instructions](https://instructions.hasbro.com/en-us) | 官方产品名、货号、装填方式、随附物、说明书、页面产品图；页面支持按品牌、名称、产品号搜索。示例：[F2249 Mandalorian](https://instructions.hasbro.com/en-us/instruction/nerf-star-wars-blaster-the-mandalorian-fires-darts-breech-load-priming-slide-includes-3-nerf-elite-darts)。 | 是逐产品检索库，不是历史总表；找不到不能证明产品不存在。图片公开转载权未自动授予。 |
| 1 | [Hasbro Newsroom Media Library](https://newsroom.hasbro.com/media-library)及年度 lookbook | 新品年份、官方描述、部分高分辨率下载入口；[2026 Lookbook](https://newsroom.hasbro.com/static-files/bd7a8f8c-7280-468e-b732-1e39efae6f4c)明确提到产品详情与高分辨率图片。 | 主要覆盖当期重点产品，不能补齐历史。媒体下载入口也没有对普通第三方给出通用转载许可。 |
| 2 | [Nerf Wiki 品牌分类](https://nerf.fandom.com/wiki/Category:Nerf_blasters)及逐页修订 | 候选发现、别名、系列/版本线索、历史产品补漏。 | 社区来源；标题数不是型号数，参数和状态仍需官方资料或实物复核。文本通常是 CC BY-SA 3.0，但要署名、链接原文并保留相同许可条件。 |
| 2 | Hasbro 官方新闻稿、合作方一手新闻稿、旧年度资料 | 联名、发售状态、年份与套装关系。 | 适合逐条确认，无法证明未出现的产品不存在。 |
| 3 | 玩家实物照片、包装照片、说明书扫描件 | 版本外观、地区、扳机色、包装和实物标识。 | 必须记录作者、原始页面、许可/书面授权；实物照片不能单独证明官方规格。 |

目录覆盖应显示为多个进度指标：`来源页面数`、`已审核候选数`、`已核实型号数`、`已核实版本数`、`缺图数`、`图片许可已确认数`。界面可写“873 个社区来源条目”，不要写“873 把枪”或“全历史 100%”。

## 图片来源与可用性

### 可以优先进入公开原型

1. **自摄图或用户明确授权图。** 让上传者选择许可或签署展示/裁切许可，保留授权证据。这是补齐长尾型号最可靠的路线。
2. **Wikimedia Commons 逐文件核验的公有领域、CC0、CC BY、CC BY-SA 图片。** [Nerf guns 分类](https://commons.wikimedia.org/wiki/Category:Nerf_guns)当前仅有 41 个文件，覆盖有限且夹杂活动照、弹药和非 NERF 产品，不能当完整图鉴；但其中已有可用型号图，例如：
   - [Longshot CS-6](https://commons.wikimedia.org/wiki/File:Nerf_Longshot_CS-6.JPG)：作者释放到公有领域；
   - [Maverick REV-6](https://commons.wikimedia.org/wiki/File:Nerf-Blaster_Maverik_Rev-6.jpeg)：公有领域；
   - [Vulcan](https://commons.wikimedia.org/wiki/File:Nerf_N-Strike_Vulcan.jpeg)：CC BY-SA 3.0；
   - [Shockwave](https://commons.wikimedia.org/wiki/File:Nerf_Shockwave.jpg)：CC BY-SA 4.0；
   - [Mega Mastodon](https://commons.wikimedia.org/wiki/File:NERF_N-Strike_Elite_MEGA_Mastodon.jpg)：CC BY-SA 2.0。
3. **Openverse 作为开放图片搜索入口。** [Openverse 文档](https://docs.openverse.org/api/reference/made_with_ov.html)说明其索引 CC/公有领域内容，但也明确提醒其不能保证许可信息准确；必须回到 Flickr、Commons 等原始落地页再次核验作者、许可版本和文件状态。

[Wikimedia Commons 的复用指南](https://commons.wikimedia.org/wiki/Commons:Reusing_content_outside_Wikimedia/en)要求按文件页确认许可、作者和署名，并明确不建议热链。CC BY 要求署名、许可链接和修改说明；CC BY-SA 还要求改编图以同一或兼容许可发布。参见 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) 与 [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/)。公有领域/CC0 也建议保留来源和作者，不要暗示其为项目背书。

### 仅作发现或身份参考，默认不要公开打包

- **Hasbro 官网、说明书站和 Newsroom 图片。** 权利归属清楚，但现行条款没有给普通第三方公开图鉴一项可转授的图片许可。`非商业` 不能代替许可。
- **Nerf Wiki / Fandom 图片。** Fandom 的[许可说明](https://www.fandom.com/licensing)明确区分文本与非文本文件；非文本文件不能假定沿用正文 CC BY-SA。[Fandom 复用帮助](https://support.fandom.com/hc/en-us/articles/360035075654-I-want-to-reuse-text-or-images-from-a-Fandom-wiki)还说明多数图片由用户按 fair use 上传，Fandom 无法代为授权。只有文件页明确标注自由许可且上传者确有权授权，或取得作者许可时才可用。
- **零售商、评测站、社交媒体、论坛和搜索引擎缩略图。** 可以用来找到型号和原作者，不能把“搜得到”当成“可复制”。零售商白底图通常仍是厂商或摄影方版权素材。

## 从 873 条安全生成可浏览卡片

1. **先保留来源实体。** 每个 Wiki `page_id` 生成 `source_entry`，保存原始标题、canonical URL、revision ID、社区字段和采集时间。不要立即把它命名为 `model`。
2. **卡片分层。** `verified_model` 才进入已核实型号统计；其余以 `community_candidate` 展示。附件、混合弹种、GelFire、红外、取消/未发售和消歧页分别打标签，支持浏览，但不进入泡棉发射器完成度分母。
3. **禁止标题式自动去重。** 括号、大小写、颜色和年份只能触发待归并簇。只有官方货号/说明书、实物标识、外观结构和可靠来源共同支持时，才建立 `candidate → model / variant / release` 关系。Redirect 仅作别名；Micro Shots、World's Smallest 等默认视为独立产品形态。
4. **社区字段加来源语义。** `Available`、年份、容量、系列、弹种应显示为“Wiki 记录”，不能直接变成当前在售或官方参数。缺字段保持未知。
5. **候选卡允许无图。** 使用统一占位图并显示“待补授权图片”；没有必要等 873 张图齐全才开放目录。图片一旦接入，必须匹配到型号/版本层级，官方型号参考图不能冒充特定地区版本实物图。
6. **计数口径写进界面。** 建议顶部显示“社区来源条目 873 / 已核实型号 44 / 已核实版本 X / 图片许可已确认 Y”，其中 X、Y从实际审核状态计算，不用 `873 - 44` 推导待办数。

## 图片入库最小规则

每张图片至少保存：`source_page`、`original_file_url`、`creator`、`rights_holder`、`license_id`、`license_url`、`attribution_text`、`checked_at`、`modified`、`rights_status`、`model_id`、`variant_id`、`match_confidence`。推荐状态只有：

- `public_domain` / `licensed` / `permission_granted`：可发布；
- `rights_pending`：只可内部审核；
- `reference_only` / `rejected`：不打包。

Commons 可通过官方 [MediaWiki Imageinfo API](https://commons.wikimedia.org/wiki/Commons:API/MediaWiki) 的 `iiprop=extmetadata` 取得作者、许可、署名要求和缩略图 URL；仍需保存文件描述页作为审核入口。不要直接热链 Hasbro、Fandom、零售商或 Commons 原图：下载经许可的版本，生成适合卡片的缩略图，放入小程序资源或自有 HTTPS 存储，并在“图片来源/关于”页展示署名、许可链接和修改说明。

## 推荐落地顺序

1. 先把 873 页导入为可搜索的 `community_candidate` 卡片，全部允许占位图；现有 44 个继续保留为富详情页。
2. 建立人工归并队列，优先处理同名簇、括号版本、Micro Shots/World's Smallest、附件、GelFire/IR/水类和取消状态。
3. 图片按“Commons/自摄授权 → Openverse 回源核验 → 请求社区作者授权 → 官方图申请许可”的顺序补齐；官方和随机网页图片只作核对线索。
4. 每补一个型号，分别完成“身份核实”和“图片权利核实”，不要用其中一个状态替代另一个。

