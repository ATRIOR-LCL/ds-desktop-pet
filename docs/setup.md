# 调试与验收

[产品介绍](../README.md) · [首次启动、更新素材与排错](../CONTRIBUTING.md)

首次克隆请先按启动指南放好 ZIP，执行 `npm ci` 和 `npm run setup`。开发时运行 `npm run dev`，查看全部表情时运行 `npm run debug`。需要测试构建版本时，先退出正在运行的桌宠，再执行以下命令。

```sh
npm run build
npm start
```

## 本地命令

本机验证环境为 Node.js 24.18.0、npm 11.16.0、Electron 45.2.1。开发时只读取 `.local-model/pet.model3.json` 和它引用的模型资源。构建版本从 `out/model/` 读取副本，Core 和着色器随渲染页面加载。位置、大小和外观保存在 Electron 用户数据目录的 `pet.json`。

| 命令 | 用途 |
| --- | --- |
| `npm run debug` | 切换棋盘格和透明背景，查看轮廓框与帧率，逐项选择和复位表情 |
| `npm test` | 运行无需 GPU 的测试，使用真实生成清单和独立临时副本 |
| `npm run typecheck` | 为官方 Framework 生成类型声明，再严格检查应用和测试 |
| `npm run build` | 构建到 out，复制清单内的资源并验证加载路径 |
| `npm run smoke` | 构建后遍历表情、复位、轻点、连击、拖动和出窗释放，保存截图到 .checks |
| `npm run smoke:desktop` | 构建后用隔离配置验证跨屏、暂停、隐藏、外观、大小和重启恢复 |
| `npm run benchmark` | 构建后顺序采集空窗、待机、互动、隐藏各 5 分钟的性能数据并汇总 |

[本机实测记录](local-validation.md)中的截图和采样文件仅保存在测试机的 `.checks/` 目录，不随源码分发。
