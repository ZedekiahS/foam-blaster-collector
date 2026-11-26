# 开发账号、本地照片与图鉴图片

核对日期：2026-09-17。适用范围：原生微信小程序；收藏备注和实物照片保存在本机，玩家评分与公开体验使用微信云开发。下述“已核对”指官方公开资料，不代表已在手机上运行通过。

## 1. 现在可以先开发什么

**图鉴、筛选和私人收藏可以不依赖云环境调试；公开评分与玩家体验需要开通微信云开发。** 腾讯云 2026-08-14 更新的微信 IDE 文档明确说明：开发者工具使用微信扫码登录；没有正式 AppID 时，可在新建项目界面选择“测试号”；该模式暂不支持微信云开发。[腾讯云官方：微信 IDE 快速安装](https://cloud.tencent.com/document/product/1831/134367)

建议导入方式：

1. 安装官方微信开发者工具后，由本人用微信扫码登录。
2. 导入本工程；使用测试号时先检查图鉴、筛选和本地收藏。
3. 使用正式 AppID 开通云环境后，创建 `reviews`、`ownerships` 两个集合，并部署 `publicReviews` 云函数，再验证公共评分和评论。

CloudBase 官方文档将创建项目和开通云环境列为不同步骤。本工程只有公开评分和玩家体验依赖云函数与云数据库；私人收藏和照片不上传。[CloudBase 官方：账号相关](https://docs.cloudbase.net/faq/account)

### 不应混淆的三个账号/身份

| 项目 | 当前用途 |
| --- | --- |
| 本人的微信账号 | 扫码登录开发者工具 |
| 小程序账号及正式 AppID | 后续进入自己的小程序管理、配置隐私指引和提交发布流程 |
| 腾讯云/CloudBase 账号与环境 | 部署公共评分、评论和基础型号拥有记录 |

以上后两项不等同。发布流程中的注册、类目、主体、备案及审核要求，须在用户正式开通时按当前管理后台核对；本次未代办，也未承诺测试号可以正式发布。[腾讯云官方：发布到微信小程序](https://intl.cloud.tencent.com/document/product/1254/73282?lang=en)

### 关于 `touristappid`

当前已确认的是官方 IDE 文档仍提供“测试号”入口；**本次没有在当前微信官方文档里独立核实 `touristappid` 这个配置字面值适用于所有最新版本**。若工程暂以该值占位，应把它理解为待工具确认的本地开发配置。导入遇到 AppID 提示时，使用工具提供的“测试号”入口；不能因此推断真机预览、上传和云接口均可用。

## 2. 本机开发者工具检查

本机已安装微信开发者工具，工程已使用其随附的 `wcc.exe` / `wcsc.exe` 编译 8 页 WXML、8 份页面 WXSS 和全局 WXSS，共 17 个文件通过。浏览器实时预览用于快速查看代码改动；模拟器完整交互和手机验证仍需在开发者工具中继续进行。[微信官方工具下载入口](https://developers.weixin.qq.com/miniprogram/dev/devtools/stable.html)

## 3. 收藏照片的最小实现建议

### 已核对的 API 行为

微信官方维护的 API 类型及说明确认：`wx.chooseMedia` 可从相册或相机选择图片，返回临时路径；`FileSystemManager.saveFile` 将临时文件保存到本地并返回 `savedFilePath`，成功后原临时路径不可继续使用。`saveImageToPhotosAlbum` 是保存到系统相册，和本需求不同。[微信官方 API 定义：ChooseMediaOption、SaveFileOption、FileSystemManager.saveFile](https://github.com/wechat-miniprogram/api-typings/blob/master/types/wx/lib.wx.api.d.ts)

### 建议调用顺序（工程建议，尚未经真机验证）

1. 用户点击“添加照片”后，完成微信隐私授权流程。
2. 调用 `wx.chooseMedia({ count: 3, mediaType: ['image'], sourceType: ['album', 'camera'], sizeType: ['compressed'] })`。
3. 将每个 `tempFiles[].tempFilePath` 交给 `wx.getFileSystemManager().saveFile`；成功后才把返回的 `savedFilePath` 放入收藏记录。
4. 用本地 Storage 存照片路径、备注和版本 ID；图片内容存在文件系统，不把大段图片 Base64 塞入 Storage。
5. 用户取消选择、拒绝权限或保存失败时，允许继续保存不带照片的收藏。只报告实际成功保存的张数。
6. 删除照片时同步清理本工程所保存的对应本地文件；编辑取消后不要留下新保存但未引用的文件。

当前限制每条收藏最多六张压缩照片，明确“仅自己可见”。它不提供换机同步、跨设备分享或后台备份。当前文件容量上限及缓存清理行为未从可访问的官方页面完整核实，不能把本地保存宣传成永久备份；实现时应处理空间不足和文件缺失。

### 隐私配置与边界

官方隐私 API 说明把 `wx.chooseMedia` 列在隐私接口示例中。可用 `wx.getPrivacySetting` 查询状态；需要同意时，通过 `button open-type="agreePrivacyAuthorization"` 的真实点击完成微信授权。`wx.requirePrivacyAuthorize` 是可选辅助接口；若注册 `wx.onNeedPrivacyAuthorization`，就必须按用户真实决定调用其 `resolve`，否则原调用会等待。[微信官方隐私 API 定义](https://github.com/wechat-miniprogram/api-typings/blob/master/types/wx/lib.wx.api.d.ts)

工程建议：只在添加照片时触发授权；拒绝不影响查图鉴、数量和备注。正式账号需在管理后台据实配置《用户隐私保护指引》，说明选择照片用于个人收藏展示、仅本地保存且不上传。本次没有登录管理后台，未验证其当前表单字段，也没有确认游客环境能完整模拟该流程。

`permission`、`requiredPrivateInfos` 和隐私保护指引不是可以互换的开关。本次未核到“只要在 app.json 随便声明 chooseMedia 就能通过”的官方依据，不应照搬此类配置；也不要把本地布尔值当作微信隐私同意。若平台隐私指引未配置，照片功能应给出准确提示，保留文字收藏可用。正式发布前需以实际 AppID 验证首次同意、拒绝、再次选择、相机权限拒绝及重启后的照片读取。[微信官方隐私开发指南入口](https://developers.weixin.qq.com/miniprogram/dev/framework/user-privacy/PrivacyAuthorize.html)

## 4. Hasbro 官图能否直接放进图鉴

**“小项目、不收费”不能据此认定已经取得官图公开再发布许可。** 目前 Hasbro US General Terms 的页面标注 2025-10-24 更新：第 2 节只授予个人、有限、非商业的服务使用许可，并限制未获明确授权的自动访问及复制；第 4 节保留其网站内容的知识产权。没有看到赋予第三方图鉴批量转载图片的许可。[Hasbro US 现行通用条款，第 2、4 节](https://docs.hasbro.com/en-us/legal/terms)

Hasbro 另有知识产权使用申请表，明确说明：批准后还需签署并返还同意函，否则不允许使用；申请也可能涉及费用。本次仅阅读，未联系官方、未提交申请。[Hasbro 官方使用申请](https://docs.hasbro.com/en-us/legal/request-form)

这份核对说明网站条款中没有现成授权，不裁定某张图片在具体国家及具体使用方式下是否适用法律例外。来源链接、署名或“非官方”声明也不应记为已获得图片许可。

### 当前实现

- 首选自己拍摄的实物照片，或摄影者明确允许本项目公开展示的投稿；另记录实物型号和版本依据。
- 获得许可的图片记录来源、作者/权利方、使用范围、凭证和到期条件。
- 731 个 NERF 型号均已接入一张外部参考图；其中 7 张开放许可图片保存在本地，其余 724 张通过 Nerf Wiki 地址加载，并明确显示来源和“许可状态待核”。
- 未获许可的 Hasbro 官图不批量下载进正式发布包；现有 31 张内部核对副本仍留在 `work/`，不进入小程序运行目录。
- 原创生成的玩具氛围插画可作为装饰，须与型号资料图分开，不能用虚构枪款代替辨识照片。

当前工程的 `reference-images.js` 先加载 731 张外部参考图映射，再用 7 张 NERF 开放许可本地图覆盖对应型号；另有 1 张 XSHOT 开放许可图。开发配置关闭了域名校验，以便测试号和本地模拟器加载 `static.wikia.nocookie.net`。正式发布前仍需在小程序后台登记合法图片域名，或把已获得许可的图片转存到自己的存储服务。

## 5. 尚待确认的事项

- 正式 AppID 对应的云环境 ID，以及 `reviews`、`ownerships` 集合和 `publicReviews` 云函数的首次部署。
- 当前本机 DevTools 版本、测试号导入及 `touristappid` 实际行为。
- 测试号对应的手机预览范围；正式 AppID 下的编译、隐私接口与照片重启持久性。
- 账号当前可选类目、隐私指引字段以及正式发布要求。
- 各张真实产品图片的具体授权；本次没有产生 Hasbro 图片授权。

资料获取说明：微信开发文档站在本次工具访问中多次返回读取失败；API 行为使用微信官方 GitHub 仓库交叉核对，测试号和扫码登录使用近期 Tencent Cloud 官方产品文档核对。没有采用第三方旧博客来证明当前平台支持范围。
