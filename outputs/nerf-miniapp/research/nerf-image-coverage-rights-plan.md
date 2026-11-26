# NERF 全型号图片覆盖与复用方案

核查日期：2026-09-17  
适用对象：公开发布的微信小程序／网站，而非只在本机展示的开发原型。

## 结论

**可以让 731 个 NERF 型号都有图片，但不能靠“把官网和搜索结果批量下载下来”完成。** 目前真正具备公开再发布依据的 NERF 型号图片只有 7 个。要把图片覆盖率做到 100%，可持续的组合是：

1. 用 Wikimedia Commons 与 Openverse 批量发现开放许可图片，逐张回源核验；
2. 向 Hasbro 申请书面许可，争取覆盖官方现有素材；
3. 为剩余长尾型号建立玩家自摄投稿，要求摄影者明确授权并保留凭证。

官网、新闻稿、商品页、论坛和百科里“看得见”的图片可以帮助识别型号，但不自动具备在公开小程序中复制、压缩、长期存储和展示的许可。若暂时没有合格图片，型号仍应入库并使用品牌化占位图；“目录完整”和“图片许可完整”需要分别统计。

## 当前项目覆盖

本地只读核查得到：

| 项目 | 数量 | 可公开发布状态 |
| --- | ---: | --- |
| 已归并 NERF 型号 | 731 | 型号资料与图片权利分开判断 |
| 已接入开放许可 NERF 图片 | 7 个型号 | 可以，前提是继续履行逐图署名、许可链接和修改说明 |
| 已保存 Hasbro 官方参考图 | 33 个型号 | `publicationRights: unverified`，只能作为内部参考；其中 30 个是开放图片之外的额外型号 |
| 开放图与官方参考图的型号并集 | 37 个型号，5.06% | 真正可公开的仍只有 7 个，0.96% |
| Nerf Wiki 图片索引 | 873 个来源条目 | 全部标为 `reference_only`；条目数也不等于独立型号数 |

现有开放图片清单在 [`open-image-sources.json`](../open-image-sources.json)，官方参考图片清单在 [`official-image-sources.json`](../official-image-sources.json)，百科参考图索引在 `miniprogram/data/directory-images.js`。

### 两个公开图片池的实际规模

- Wikimedia Commons 的 [`Category:Nerf guns`](https://commons.wikimedia.org/wiki/Category:Nerf_guns) 当前通过[官方 MediaWiki API](https://commons.wikimedia.org/w/api.php?action=query&format=json&list=categorymembers&cmtitle=Category%3ANerf_guns&cmtype=file&cmlimit=500)返回 41 个文件。里面混有同一型号的多角度照片、弹药、活动照、视频和 XSHOT，因此 41 不能当作 41 个 NERF 型号；当前项目已从中核实并接入 7 个 NERF 型号。
- [Openverse 官方 API 的 `nerf` 查询](https://api.openverse.org/v1/images/?q=nerf&page_size=20&license=cc0,pdm,by,by-sa)在本次核查时报告 240 条结果，其中本轮遍历到的来源为 Flickr 231 条、Wikimedia 9 条。结果大量是活动照、改装、弹药、同图组和与产品无关的 “nerf” 词义，不能直接映射成 240 个型号。它仍能发现 Commons 分类之外的候选，例如 Blast-a-Ball、Magnus、Proton 和 Sprinter，但每张都必须回到原始 Flickr 页面重新确认作者、许可与型号。

这说明开放网络图片可以继续增加覆盖，但单靠现有公开索引不可能可靠地补齐 731 个型号。

## 各来源能否用于公开小程序

| 来源 | 能否把本地副本放进公开小程序／自有 CDN | 必须满足的条件 | 不能假设的事项 |
| --- | --- | --- | --- |
| Wikimedia Commons | **可以，逐文件判断** | 文件页明确为公共领域、CC0、CC BY 或 CC BY-SA；保存作者、来源页、具体许可证版本；CC 图片显示署名和许可链接；注明压缩、裁切等修改 | Commons 不是统一许可证仓库；不能因文件位于 Commons 就忽略单个文件页条件 |
| Openverse | **只作为搜索入口** | 使用 API 返回的 `foreign_landing_url` 回到原站，重新核对作者、许可版本、原始文件和当前状态 | Openverse 明确表示不能保证许可信息准确，搜索命中不能直接发布 |
| Flickr 等 Openverse 上游 | **可以，若原始作品页仍明确给出合格 CC 许可** | 保存作品页、作者、作品标题、许可版本、核验日期和原图 URL；发布时履行该版本许可证 | 不能只保存 Openverse 缩略图或只相信索引中的旧元数据 |
| Hasbro 官网、说明书站、Newsroom／Lookbook | **默认不可以批量转载** | 取得覆盖小程序／网站、地区、期限、修改和存储方式的书面许可 | “官网图”“可下载高清图”“非商业项目”都不等于取得第三方公开转载许可 |
| Nerf Wiki／Fandom | **只有单个文件页明确自由许可时才可以** | 对每个非文本文件核验作者、来源和许可；不能沿用正文的 CC BY-SA 声明 | Fandom 官方说明明确要求：非文本媒体不得假定与正文使用同一许可 |
| Amazon、淘宝、京东、闲鱼、论坛、社交媒体、搜索缩略图 | **默认不可以** | 找到摄影权利人并取得授权，或追溯到另一个明确开放许可的原始来源 | 商品上架、公开可见、标注来源或无水印都不构成转载许可 |
| 玩家本人拍摄并投稿 | **可以，是补齐长尾的主路径** | 投稿者确认本人拥有照片权利并选择明确许可；保留授权版本、时间和账号记录；审核图片与型号／版本的匹配 | “上传即授权”不能只藏在模糊条款里，也不能接受转载他人的商品图 |

### Wikimedia 与 Creative Commons 的具体义务

[Wikimedia 的外部复用指南](https://commons.wikimedia.org/wiki/Commons:Reusing_content_outside_Wikimedia/licenses)要求查看每个文件描述页，并按其许可证履约。[MediaWiki `imageinfo` API](https://commons.wikimedia.org/wiki/Commons:API/MediaWiki)可用 `iiprop=extmetadata` 读取文件页元数据；[机器可读元数据说明](https://commons.wikimedia.org/wiki/Help:Machine-readable_data)列出了 `Credit`、`Artist`、`LicenseUrl`、`LicenseShortName`、`Copyrighted` 等字段。

- [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)允许复制、公开展示和修改，包括商业用途；需要适当署名、许可证链接并说明修改，且不能暗示作者背书。
- [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/)增加了相同方式共享要求：若裁切、调色等处理构成改编，改编后的图片应按同一或兼容许可证发布。小程序的其他代码和独立内容不应因此被描述为 CC BY-SA；需要明确标识受该许可证约束的是对应图片及其改编版本。
- [Public Domain Mark](https://creativecommons.org/publicdomain/mark/1.0/)表示作品被识别为无已知版权限制，但仍可能存在商标、人格权、隐私权或不同司法辖区的差异。项目仍应保留来源和作者信息。

CC 许可证只处理许可人有权授予的版权等权利，不授权 NERF 商标，也不允许暗示 Hasbro、摄影作者或上传者认可本项目。产品图应配“非官方收藏图鉴”说明，并只作事实性的型号识别。

### Hasbro 官方素材的边界

[Hasbro 现行使用条款](https://docs.hasbro.com/en-us/legal/terms)第 2.1 节只提供个人、有限、可撤销、非转让的非商业服务访问许可；第 2.3 节限制未经授权的自动访问与复制；第 4 节保留站内图片等知识产权。公开微信小程序并不等同于个人访问。

[Hasbro Media Library](https://newsroom.hasbro.com/media-library)提供 Logo 和 2026 Lookbook 等下载，但页脚同时声明全部图像、商标和 Logo 受知识产权保护并受 Hasbro 使用条款约束。Lookbook 中的“download images here”适合新闻资料分发，页面没有给普通第三方收藏应用一项覆盖全部产品图的通用再发布许可。

如要采用官方产品图，应走 [Hasbro 官方使用申请表](https://docs.hasbro.com/en-us/legal/request-form)。该页面明确写明：只有收到 Hasbro 的授权信并签署同意后才算获得授权。申请中应写清：

- 项目是中文 NERF 收藏图鉴；
- 发布载体为微信小程序和网站；
- 覆盖中国大陆及网站可能访问的其他地区；
- 图片会被缩放、转码、生成缩略图并存储在自有云端；
- 是否含广告、赞助、导购或付费功能；
- 使用期限、图片数量、署名方式和撤下机制。

在书面许可到达之前，33 张官方参考图继续保持 `unverified/reference_only`，不进入正式公开包。

## 补齐 731 个型号的可执行流程

### 第一层：自动发现，不自动发布

为每个型号生成检索词：

```text
NERF + 英文型号名
NERF + 别名
NERF + 系列 + 型号
NERF + 产品货号
```

1. 先查 Commons MediaWiki API 的文件名、描述、分类与 `extmetadata`；
2. 再查 Openverse，限制为 `cc0,pdm,by,by-sa`，优先 `wikimedia,flickr`；
3. 精确名称无结果时再查别名和货号；
4. 所有命中先进入 `candidate` 队列，不直接显示；
5. 对同一摄影组去重，并把“改装后的枪”“多人活动照”“包装局部”“弹药”等标为不合格封面或仅作详情补图。

[Openverse 自己的说明](https://docs.openverse.org/api/reference/made_with_ov.html)要求使用者再次验证具体作品的许可。API 可提供 `license`、`license_version`、`creator`、`source`、`provider`、`url`、`thumbnail` 和 `foreign_landing_url` 等字段，字段定义见其[官方媒体属性文档](https://docs.openverse.org/meta/media_properties/api.html)。

### 第二层：人工审核后才入库

每张候选图片至少要通过：

1. 原始作品页仍可访问；
2. 作者／权利人明确；
3. 许可证类型和版本明确，并允许公开再发布；
4. 图中确实是目标型号；无法确定版本时只挂型号层；
5. 没有把改装外观、其他地区版本或相似型号当成标准产品图；
6. 没有水印、个人住址、收据、未授权人物肖像等不适合公开展示的内容；
7. 保存证据快照、核验日期和原文件哈希；
8. 生成缩略图后填写修改说明和改编图片许可证。

推荐状态流：`candidate → source_verified → model_verified → approved → published`；任一权利信息缺失则进入 `rights_pending`，而不是先发布后补。

### 第三层：玩家自摄补齐长尾

开放许可检索完成后，剩余型号按“想收人数／访问量／缺图年份／中国大陆常见度”排序征图。投稿页应要求：

- 只上传本人拍摄的照片；
- 默认选择 **CC BY 4.0**，授权项目公开展示、压缩、裁切、转码和长期保存；
- 展示摄影者希望使用的署名；
- 选择型号、版本、地区、货号和配色；
- 尽量使用纯背景，不出现人脸、地址、快递单和订单信息；
- 未成年人投稿由监护人确认授权；
- 管理员审核后才公开，并提供撤下申请入口。

如果不希望玩家照片被其他站点依法复用，可以改用单独的项目展示授权；但那就不属于“开放许可图片”，且每次迁移到新平台都要确认授权范围。为了长期维护和公开可用，CC BY 4.0 更简单。

## 图片数据与存储建议

每张图建议保存这些字段：

```text
imageId, modelId, variantId, role
sourcePage, originalFileUrl, creator, rightsHolder
licenseId, licenseVersion, licenseUrl, attributionText
publicationRights, usageScope, permissionEvidence
sourceRevision, checkedAt, originalHash
modified, modificationNote, derivativeLicense
matchStatus, publishStatus, takedownStatus
```

图片本体不要全部放进小程序主包。当前 8 张开放图平均约 22.9 KB；若 731 个型号只放一张同等尺寸图片，也约 16.7 MB，还没有详情大图和多版本照片。建议：

- 目录卡片使用约 360–480 px 的 WebP/JPEG 缩略图；
- 详情页按需加载 960–1280 px 图片；
- 图片存到自有对象存储／CDN，JSON 只保留 URL、尺寸、哈希和权利元数据；
- 首屏只加载当前品牌与可见卡片，失败时回退到品牌占位图；
- 设置长期缓存，图片换版时通过带哈希文件名更新；
- 提供统一“图片来源”页，详情页只显示紧凑署名入口。

## 推荐实施顺序

1. 保留 731 个型号全部可浏览，缺图先使用品牌化占位图。
2. 对 731 个型号运行 Commons/Openverse 候选发现，生成审核队列；先复核本轮已发现但未接入的明确型号候选。
3. 同时提交 Hasbro 图片使用申请；未得到书面许可前不把现有 33 张官方参考图改成可发布状态。
4. 上线玩家自摄投稿与审核，优先补中国大陆常见型号、收藏人数高的型号和同型号的国行／海外版本照片。
5. 首页同时显示“型号目录覆盖率”和“授权图片覆盖率”，避免把 731 个卡片误报成 731 张图片已经合规完成。

**可验收的完成标准：** 731/731 个型号有卡片；每个型号至少一张 `approved` 图片或明确占位图；正式图片的来源、许可、署名、修改记录和型号匹配全部可追溯；`reference_only` 与 `rights_pending` 图片不会被正式环境加载。
