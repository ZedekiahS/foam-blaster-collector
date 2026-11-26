# 官方型号图片核查记录

核查日期：2026-09-16。适用范围：本机开发中的 Nerf 图鉴，尚未公开发布。

**可以先完成官方型号图片与出处的核对，作为本地开发参考素材；本次未取得公开图鉴的图片转载许可，也不把“非商业”“本地预览”直接写成已获授权。**

## 许可：已确认与未确认

### 已确认

- [Hasbro US 现行使用条款](https://docs.hasbro.com/en-us/legal/terms)页面标注最后更新于 2025-10-24。第 2.1 节允许个人、非商业地访问和使用服务；第 2.3 节另有复制、改编及自动访问方面的限制，第 4 节保留知识产权。这不等于明确授予第三方图鉴复制和展示全部产品图片的许可。
- 一份仍能访问的[旧版官方条款 PDF](https://www.hasbro.com/common/documents/430E4F3F6BFD10148A8EF35124427085/408808C29DCF4C2CB07B7A911DBA88D4.pdf)正文日期是 **2017-11-27**，其中曾明确允许为个人、非商业家庭用途复制、打印或下载资料，并要求保留权利标识。不能因为这份旧文件仍在线，就认定它覆盖今天的新下载或公开图鉴。
- [官方 Logo and Usage Guidelines 页面](https://newsroom.hasbro.com/node/30426)提供品牌指南和 Logo 下载，但下载入口本身没有构成对全部 Nerf 产品照片的通用转载许可。
- [官方素材使用申请入口](https://docs.hasbro.com/en-us/legal/request-form)提供另行申请使用的路径。本次没有提交申请、联系 Hasbro 或取得批准。

### 尚未确认

- 未找到明确适用于这个第三方收藏图鉴的、现行的个人本地原型图片复制许可或通用编辑性图片许可。
- 品牌指南链接在本次读取时返回 403，未能核查其全部条件；不能据此断言官方不存在任何特殊媒体许可。
- “未核到许可”不是“已认定任何使用都违法”。具体使用是否适用法律例外不是本轮结论；公开发布前仍应单独解决图片来源与使用依据。

建议内部记录状态为：**官方来源已核实；本地复制／公开展示授权待确认**。产品界面可写“官方型号参考图”，不要写“官方授权图”。注明来源也不能替代许可本身。

## 接入结果

已下载并逐张目视核对 10 款官方图片，接入小程序和浏览器原型。完整来源及图注记录在 `official-image-sources.json`。另两款 Saturn XX-1000、Barrel Break IX-2 暂缺。Stryfe A0200 页面实际图片为橙色机身；Retaliator 为白蓝机身、橙扳机，界面按实际图片标注。浏览器已确认卡片和 Stryfe 详情的显示；小程序原生渲染待微信开发者工具验证。

## 首批六款型号的官方来源

以下 5 个图片地址均来自公开官方页面实际 HTML 的图片属性，已还原为原始图片链接，不是猜测路径。下载及目视检查已经完成；Saturn 未找到已核实的独立图片，保留待补。

| 型号 | 官方页面与编号 | 页面实际图片 | 适用边界 |
| --- | --- | --- | --- |
| Shockwave RD-15 | [西语官方说明书页](https://instructions.hasbro.com/es-es/instruction/nerf-elite-2-0-shockwave-rd-15)，页面 E9527 | [官方 JPG](https://www.hasbro.com/common/productimages/es_ES/DBF8F44BADC4411D9E393E585A949CBE/C187DA1BAC674CDD9D6AC4F31E4092BB.jpg) | 官方共用说明书同时列 E9527、E9531；图片仍只作为型号参考，不能标成已核实的国行 E9531 灰扳机实物。 |
| Stryfe | [官方 A0200 产品页](https://consumercare.hasbro.com/en-in/product/nerf-n-strike-elite-stryfe-blaster/4DCF0C2F-5056-900B-1022-57914B10C5D0) | [官方 JPG](https://www.hasbro.com/common/productimages/en_IN/4dcf0c2f5056900b102257914b10c5d0/C1F5669B50569047F5EC27449C291650.jpg) | 原始 A0200 页面，不是 E2341/CQ-10 套装；接入前确认蓝橙外观。页面地区 en-IN 不足以证明实物销售地区。 |
| Retaliator | [官方 98696 说明书页](https://instructions.hasbro.com/en-us/instruction/nerf-n-strike-elite-retaliator) | [官方 JPG](https://www.hasbro.com/common/productimages/en_US/c7550c585056900b100a3e6eb148c8a8/67833b645dfeea208b90ca902dcf30c9f61b9d61.jpg) | 美区页面型号参考图，不能套用为澳洲或中国大陆灰扳机照片。 |
| Saturn XX-1000 | [官方 2020 Rival 产品资料 PDF](https://www.hasbro.com/common/documents/430E4F3F6BFD10148A8EF35124427085/55E18460B09C49D48B98111CFCFCB2F0.pdf)，第 1–2 页 | 未核到独立图片 | PDF 证实 Saturn 产品及 10 发容量等信息；E8520 暂只取得零售／百科线索，不作为本轮已确认官方编号。 |
| Sprinter | [官方 F8625 说明书页](https://instructions.hasbro.com/fr-ch/instruction/nerf-n-series-sprinter-motorized-blaster-16-nerf-n1-darts-compatible-only-with-nerf-n-series-blasters-8) | [官方 JPG](https://www.hasbro.com/common/productimages/fr_CH/C020A21269434797AA7BDB105BA1159F/F44A5786331A4D1B9C017F323C68660E.jpg) | 瑞士法语页面型号参考图，不证明中国大陆版本配置。 |
| Centurion | [官方 A3700 说明书页](https://instructions.hasbro.com/en-us/instruction/nerf-n-strike-elite-centurion-blaster) | [官方 JPG](https://www.hasbro.com/common/productimages/en_US/62f9eea050569047f52d49ffe1697b3a/0ea527bdc86f283ad403b4d49e39da773f863fa5.jpg) | 美区页面型号参考图，不证明国行灰扳机或其他再版配色。 |

### 说明书证据与关联限制

- Shockwave 的[官方多语说明书](https://assets-us-01.kc-usercontent.com/500e0a65-283d-00ef-33b2-7f1f20488fe2/88dd1c14-f9d7-4233-baab-135a2c6877db/E95272210_INST_NER_ELITE_2.0_SHOCKWAVE_RD15_RC_FAR.pdf)列出 **E9527、E9531 / PN00057138**；另有[中文 E9531 说明书](https://assets-us-01.kc-usercontent.com/500e0a65-283d-00ef-33b2-7f1f20488fe2/f7116ad0-4b5e-4603-a23b-9ff76eb32605/E9531SA20_INST_NER_ELITE_2_SHOCKWAVE_RD_15_REV_FAR.pdf)，编号 **0721E9531SA20**。共用说明书只能支持型号家族关联，不能证明每个地区的性能、颜色和扳机一致。
- 其他页面提供的官方说明书入口分别为 [A0200](https://consumercare.hasbro.com/api/download/A0200_en-in)、[98696](https://instructions.hasbro.com/api/download/98696_en-us_nerf-n-strike-elite-retaliator.pdf)、[F8625](https://instructions.hasbro.com/api/download/F8625_fr-ch_nerf-n-series-sprinter-motorized-blaster-16-nerf-n1-darts-compatible-only-with-nerf-n-series-blasters-8.pdf)、[A3700](https://instructions.hasbro.com/api/download/A3700_en-us_nerf-n-strike-elite-centurion-blaster.pdf)。此处记录页面提供的下载关联，未把文件名当成地区实物鉴定结果。
- Saturn 的说明书站搜索在当前网络会跳转至 en-SG，未返回匹配；这只是本轮检索限制，不能推断官方从未提供相关图片。

## 接入规则

1. 这些资料挂在**型号**下面，统一标“官方型号参考图”。版本实物图仍可单独补充。
2. 保存来源页、原始图片 URL、页面货号、核查日期以及适用范围；当前工作清单保存在 `work/official-images-a.json`。
3. 不从网站语言／国家路径推定国行，不从同型号推定不同地区的扳机和性能一致，不以其他 Rival 型号补 Saturn 的空缺。
4. 本记录不宣称获得公开转载授权，也不把当前本地开发素材状态包装成公开图鉴已经可以发布。
