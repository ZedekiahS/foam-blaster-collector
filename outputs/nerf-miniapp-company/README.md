# 三品牌软弹图鉴 · 微信小程序本地开发版

这是原生微信小程序工程，使用 JavaScript、WXML、WXSS，无 npm 依赖。当前版本加入 NERF、Dart Zone、ZURU XSHOT 三个品牌入口；每个品牌独立浏览，收藏与想收清单统一管理。

## 当前目录口径

| 品牌 | 默认图鉴型号 | 默认图鉴版本 | 完整数据 | 说明 |
| --- | ---: | ---: | ---: | --- |
| NERF | 731 | 853 | 同左 | 845 条 Wiki 普通来源记录归并，并补入人工核实版本 |
| Dart Zone / Prime Time Toys | 102 | 179 | 同左 | 含 Dart Zone、Adventure Force、Air Zone 等有制造商证据的发行名 |
| ZURU XSHOT | 64 | 155 | 72 型号 / 167 版本 | 默认含泡沫镖、Chaos 圆弹和泡沫箭；8 个 Hyper Gel 型号保留但默认排除 |
| **合计** | **897** | **1,187** | **905 型号 / 1,199 版本** | 均为有来源的归并记录 |

这些数量是本轮公开资料能支持的**已审计下限**，不是品牌官方公布的历史总数。47 个 Dart Zone 官网商品页和早期统计的 63 个 XSHOT 页面条目只是当前页面样本，不能当完整数量。

## 已实现

- 首页选择品牌；图鉴内保留品牌切换入口。
- 按品牌、系列、子系列、首次发行年份、弹种、动力、上膛、供弹、装填、发射方式与机械特点筛选。
- 目录按“型号 → 版本／配色 → 地区／渠道”展开；未知字段明确显示待核，配色本身不作为地区性能差异的证据。
- 收藏与想收混合显示三个品牌，并同时使用品牌文字、固定强调色和不同边缘形状区分，颜色不是唯一标识。
- 收藏支持数量、版本待确认、备注、本机照片、私人评分、追评与补充留言；还可以创建自定义收藏集，挑选目标型号并按已拥有记录自动计算完成度。
- 底部导航为“图鉴、我的收藏、论坛、其他”；想收清单、拍照识别与资料设置集中在“其他”。
- 论坛使用独立主题与回复数据；帖子流只分“全部帖子／我的帖子”，求购作为帖子标签混排。昵称头像与管理员审核入口放在“其他”，主题可选关联型号，求购帖必须关联型号。
- 拍照识别已完成相机／相册授权、选图和预览入口，识别模型与服务端推理仍需上线前接入和验证。
- XSHOT Hyper Gel 数据保留在统一目录中，默认软弹页面不展示。
- 浏览器实时预览在代码重建后自动刷新；微信原生行为仍以开发者工具和真机为准。

## 打开工程

1. 安装官方[微信开发者工具](https://developers.weixin.qq.com/miniprogram/dev/devtools/download.html)。
2. 导入本目录 `nerf-miniapp`，不要只导入 `miniprogram` 子目录。
3. 还没有正式账号时可先使用测试号，后端选择“不使用云服务”。当前本地目录、收藏和想收不需要微信云。
4. 需要账号同步、公共评论、举报审核或定时查价时，再接入云数据库和服务端任务。

账号与图片说明见 [ACCOUNT-AND-IMAGES.md](ACCOUNT-AND-IMAGES.md)。

## JSON 与响应速度

统一运行时目录 `miniprogram/data/unified-catalog.js` 约 0.77 MB。731 张 NERF 参考图中只有 20 张开放许可图片存入本地，其余使用远程地址，因此不会把数百张原图塞进小程序包；当前主包约 1.97 MiB。系列首页每次显示最多 8 个系列、每组最多 4 款，搜索和排序列表每批最多 24 款；远程卡片优先加载 480 像素缩略图，实物照片保存前再次压缩并在离屏时延迟解码。

因此，基础图鉴继续使用本地 JSON／CommonJS 文件即可。数据库主要用于会持续增长或多人写入的数据，例如账号、评论、举报、价格历史和云同步；它不是当前产品详情点击速度的前提。

## 图片

731 个 NERF 型号现在都有对应参考图：20 张可公开复用的图片以本地缩略图保存，其余 711 张通过 Nerf Wiki 图片地址加载。卡片和详情页直接显示图片；本地开放图片标为“开放许可参考图”，其他图片标为“型号参考图”，并保留原条目链接与许可待核状态。外部图片加载失败时回退到品牌占位图。

另有 1 张 XSHOT Regenerator 开放许可图，因此当前开放许可／公共领域图片合计 21 张。完整记录见 [OPEN-IMAGE-NOTES.md](OPEN-IMAGE-NOTES.md) 和 [open-image-sources.json](open-image-sources.json)。

开发配置已关闭合法域名校验，便于测试号和本地模拟器直接加载外部图片。正式发布前需要在小程序后台登记 `static.wikia.nocookie.net`，或把已获得许可的图片转存到自己的图片服务。

33 条 Hasbro 官图记录的公开再发布许可均未得到确认，其中 31 张曾下载作内部型号核对，现已全部移出可发布小程序目录。Dart Zone 本轮没有找到准确匹配且许可明确的开放图片，因此继续显示待补状态。官方网页图片可以作为资料来源，但“来自官网”不等于自动获得再次发布许可。

图片只证明型号外观，不证明具体地区、扳机颜色、速度或批次。中国大陆灰扳机与其他地区版本必须继续分版本记录。

全型号图片的许可边界、Commons／Openverse 候选审核、Hasbro 授权申请和玩家自摄投稿方案见 [NERF 全型号图片覆盖与复用方案](research/nerf-image-coverage-rights-plan.md)。

## 运行检查

本机有 Node.js 即可，无需安装依赖：

```text
npm test
npm run check
```

完整验证结果见 [VALIDATION.md](VALIDATION.md)，归并口径见 [NORMALIZATION.md](NORMALIZATION.md)。两品牌专项研究及可审计 JSON 位于 `research/`。

## 文件结构

```text
project.config.json
miniprogram/
  data/unified-catalog.js   三品牌运行时目录
  data/brands.js            品牌入口与视觉标识
  data/open-images.js       开放许可型号图及署名信息
  data/remote-reference-images.js 731 个 NERF 外部参考图映射
  data/reference-images.js  合并图片入口，开放许可图片优先
  assets/open/              压缩后的开放许可本地图片
  core/                     筛选、收藏和目录逻辑
  pages/brands/             品牌首页
  pages/catalog/            品牌图鉴与系列分组
  pages/directory/          型号—版本—地区目录
  pages/collection/         三品牌收藏
  pages/collection-set/     自定义收藏目标与进度
  pages/forum/              独立论坛主题列表与发帖
  pages/forum-thread/       论坛主题与回复
  pages/community-profile/  论坛昵称与头像
  pages/community-admin/    论坛举报审核
  pages/more/               想收、识别与设置入口
  pages/wanted/             三品牌想收
  pages/recognition/        拍照识别选图与预览
cloudfunctions/             公开评分、论坛账号、主题、回复与举报审核云函数
tests/                      Node 行为与数据完整性测试
scripts/check.js            静态检查与运行包体积核算
research/                   研究说明和归并 JSON
```
