# 图鉴照片如何入库

当前版本保留 `variant.images: []`。`data/remote-reference-images.js` 为 731 个 NERF 型号各关联一张 Nerf Wiki 外部参考图；`data/open-images.js` 另接入 8 张公共领域或 CC BY-SA 型号图，`data/reference-images.js` 会让开放许可图片优先覆盖外部参考图。作者、来源页、许可证、核验日期和图片处理说明来自根目录 `open-image-sources.json`。

31 个曾下载的 Hasbro 官方网页参考图已经移到 `work/hasbro-unlicensed-reference-images/`，不进入小程序运行包。`data/directory-images.js` 索引的 873 个 Nerf Wiki 百科参考图中，731 张用于型号外部参考；这些图不声明已取得批量再发布许可。个人收藏照片存在 `item.photos`，仅为本机文件路径；它们不自动成为公共图鉴照片。

## 后续公共图片记录

每张图至少区分：

| 字段 | 用途 |
| --- | --- |
| `id`、`modelId`、`variantId` | 关联型号；具体版本未确认时 `variantId:null` |
| `role` | `cover` 封面、`trigger` 扳机、`marking` 货号或标识、`packaging` 包装、`detail` 结构细节 |
| `filePath` | 获准使用后存储的图片路径或云文件 ID |
| `sourceUrl` | 原始来源页，不把来源网址当作转载许可 |
| `creator`、`rightsHolder` | 摄影作者及权利方 |
| `rightsStatus` | `pending` 待确认、`own` 自摄、`licensed` 已授权、`public-domain` 公共领域 |
| `permissionEvidence`、`usageScope` | 许可凭证和允许展示、裁切等使用范围 |
| `credit`、`expiresAt` | 署名要求和许可到期条件（无到期则 `null`） |
| `license`、`licenseUrl` | 许可证名称和完整链接 |
| `modified`、`modificationNote` | 是否处理图片，以及压缩、裁切、调色等说明 |
| `verificationStatus` | 图片是否确实对应声称的版本 |

此表已用于首批开放图片；公共上传和审核后台尚未接入。`pending` 图片不应进入正式公开图鉴。

## 优先补哪些照片

1. 整体侧面图：让玩家快速识别型号。
2. 扳机、机身标识和货号：辅助区分版本，不能只凭颜色下结论。
3. 装填口、弹匣、弹壳和活动机构：展示具体玩法。
4. 包装和销售地区证据：补齐来源，避免把其他地区的同色版本当国行。

官网和商品页图片可以作为查资料的线索；获得适当使用许可后再录入公开图片库。首批清单见 [开放许可型号图记录](OPEN-IMAGE-NOTES.md)，通用依据见 [账号与图片说明](ACCOUNT-AND-IMAGES.md)。
