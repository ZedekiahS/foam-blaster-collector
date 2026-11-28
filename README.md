# 软弹收藏家

一款浏览软弹玩具图鉴、管理私人收藏的原生微信小程序。用户可以按品牌和型号查资料，把感兴趣的型号加入想收清单，或自建收藏集并跟踪收集进度。

| 工程 | 功能与配置 |
| --- | --- |
| [个人版](outputs/nerf-miniapp) | 图鉴、收藏集、想收清单、本机评分和文字备份。收藏与评分保存在设备上。 |
| [公司版](outputs/nerf-miniapp-company) | 另含独立论坛、型号评论及配套云函数。工程默认使用 `touristappid`，部署需要公司主体的 AppID、适用类目和云环境。 |

## 本地运行与验证

在微信开发者工具中导入上表对应的工程目录。在仓库根目录使用 Node.js 和 npm 运行以下命令即可重建数据并验证两个版本。

```sh
npm run build:data
npm test
npm run check
```

数据重建使用仓库内的型号参数、来源链接和图库地址索引，可以离线运行。测试覆盖两个版本的功能与版本隔离，静态检查覆盖页面引用、语法和小程序主包大小。

### 图鉴维护工具

| 任务 | 输入与命令 |
| --- | --- |
| 更新三品牌型号目录 | NERF 基础目录位于各版的 `miniprogram/data/`，Dart Zone 与 XSHOT 的型号和版本来自各版 `research/*-catalog-normalized.json`。同步修改两版对应资料后，运行 `npm run build:data`。 |
| 更新开放许可图片 | 在各版 `open-image-sources.json` 登记型号、来源、作者和许可，将图片放入 `miniprogram/assets/open/`，再运行 `npm run build:data` 更新索引及封面。 |
| 测量目录性能 | 运行 `node work/benchmark-catalog-performance.js`。输出包括本机 Node.js 中的加载、筛选、分组和查询耗时。公司版可追加 `--app outputs/nerf-miniapp-company`。 |
| 微信原生布局编译 | 安装 Windows 版微信开发者工具后，在 PowerShell 中运行 `.\work\compile-native-layout.ps1`。公司版追加 `-Edition nerf-miniapp-company`。自定义安装可用 `-CompilerDirectory` 指向含 `wcc.exe`、`wcsc.exe` 的目录。 |

## 图鉴与图片来源

默认图鉴收录 NERF、Dart Zone 和 XSHOT 共 897 个软弹玩具型号。电池数量、规格和备选电源按型号记录，资料中保留对应来源和核实程度。详见[电池资料说明](work/BATTERY_DATA.md)。

图鉴保留各图片的来源和署名。外部图库通过链接加载，可用性取决于图源。开放许可图片的再利用须遵守其各自的许可条件。

个人版只分享公共图鉴页面，私人评分、照片和备注保存在设备上。两版的功能边界见[版本维护说明](docs/EDITIONS.md)，公司版的云环境设置见[云函数部署说明](outputs/nerf-miniapp-company/cloudfunctions/README.md)。
