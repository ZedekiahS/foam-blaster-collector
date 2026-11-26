# 电池资料生成与核实边界

个人版与公司版共用同一套产品事实，论坛、评分及主体能力不参与电池资料生成。

## 重建

在仓库根目录运行，无网络及额外 npm 依赖：

```powershell
node work/build-product-details.js --app outputs/nerf-miniapp
node work/build-product-details.js --app outputs/nerf-miniapp-company
node outputs/nerf-miniapp/tests/battery.test.js
node outputs/nerf-miniapp-company/tests/battery.test.js
```

生成器读取每版的 `miniprogram/data/unified-catalog.js`、共享的 `work/model-facts.json` 和 `work/battery-overrides.json`，输出每版的 `miniprogram/data/product-details.js` 和 `research/battery-data-audit.json`。更新资料时应先修改输入，再重建两个版本。有本地来源快照的维护者也可以用 `work/extract-model-facts.js` 重新提取型号参数。

## 2026-10-23 修复

- 原转换只取第一个电池组，然后把全文第一个括号附到它后面。MK-3 因此丢失 LiPo 选项并把 XT-60 接口错误附给 AA 电池。转换现在按原位置替换，保留全部电源及其用途、接口备注。
- AA/AAA/C/D 分别显示 5号/7号/2号/1号。明确的灯光、音效、相机用途保留。
- 没有数量的充电电池不补造“1块”；随附数量只从明确的清单条目读取。补齐 Omnia Pro 原快照中的锂离子电池。
- 手动动力只输出“发射无需电池”。若资料记录灯光或配件需要电池，优先保留该信息，不能据手动发射推断整把无需电池。
- Hera 与 Nemesis 排除必须换用其他型号电池托盘的电池规格，避免用户按原装配置直接购买错误规格。

当前 897 个泡棉型号中有 170 个显示电池/手动发射信息，727 个仍未确定。170 个不是 170 个官方核实结果：2 个官方重新核实、1 个混合来源、2 个快照复核、140 个原快照电池字段、1 个随附件快照、23 个已整理手动动力模型及1个人工详情手动说明。

## 重点来源

| 型号 | 本次核实情况 | 依据与边界 |
| --- | --- | --- |
| MK-3 | 混合来源 | [Dart Zone 官方文章](https://dartzoneblasters.com/blogs/blog/dart-zone-mk-3-pro-series)确认8节AA；LiPo和XT-60保留Wiki快照，不补推电压、倍率和尺寸。 |
| Hera MXVII-1200 | 官方重新核实 | [Hasbro 说明页](https://instructions.hasbro.com/en-sg/instruction/nerf-rival-phantom-corps-hera-mxvii-1200)列6节C碱性电池及Rival专用充电电池组，均另售。 |
| Prometheus MXVIII-20K | 官方重新核实 | [Hasbro 说明页](https://instructions.hasbro.com/en-ca/instruction/nerf-rival-prometheus-mxviii-20k)列随附1块9.6V NiMH电池。 |
| Nemesis MXVII-10K | 快照复核 | 原Wiki正文及其中官方产品描述转录列6节D或Rival电池组；官方历史归档本次不可读取，不标为官方重新核实。 |
| Perses MXIX-5000 | 快照复核 | 原Wiki随附清单及官方描述转录分别支持NiMH及9.6V；不同资料容量不一致，不写入mAh。原官方归档本次不可读取。 |

逐型号来源、原字段、核实级别在生成审计JSON中。来源字段是开发维护证据，不在产品页面堆积“已检查”“待开发”等说明。详情只显示电池要求和必要的来源链接。

## 验证

修复前，实际生成数据的3项回归均失败：MK-3多电源、Hera替代电池、Perses电压。修复后两版各6项电池回归通过，包括多组用途不串位、未知数量不推断、来源级别区分及905个数据对象的审计值与页面事实一致。

这套测试验证转换与已记录来源的一致性，不证明所有快照内容均为官方当前规格。后续核实应按确切型号、货号和地区逐条增加官方依据。
