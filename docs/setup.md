# 从源码启动大肥鱼

[返回产品介绍](../README.md)

## 第一次使用

准备好 Node.js 24、Mao绒绒家园少女版的运行包和 Live2D Cubism SDK for Web 5-r.5。电脑需支持 WebGL 2，最大纹理尺寸至少为 8192。首次安装依赖和下载 SDK 需要联网，准备好后桌宠可以离线运行。

1. 在项目根目录运行 `npm ci` 安装依赖。
2. 在 [Live2D 官方下载页](https://www.live2d.com/en/sdk/download/web/) 阅读并同意许可后，下载 **Cubism SDK for Web 5-r.5**。将压缩包内包含 Core、Framework 和 Samples 的那一层解压到 `vendor/cubism/`。
3. 将自己取得的[少女版运行包](https://gf.bilibili.com/item/detail/1108214047)放到下列位置。已有完整的 `.local-model/` 时可以跳过这一步。无需 PSD 和 CMO3 源工程。

```text
ds-desktop-pet/
├── 01大肥鱼+工程/
│   └── 大肥鱼-B站/
│       ├── 大肥鱼.model3.json
│       ├── 大肥鱼.moc3
│       ├── 大肥鱼.8192/
│       └── EXP/
└── vendor/
    └── cubism/
        ├── Core/
        ├── Framework/
        ├── Samples/
        └── cubism-info.yml
```

目录树只列出部分文件，请保留完整运行包和 SDK。首次启动时，如果 `.local-model/` 目录不存在，启动脚本会从原包生成一份运行副本。

```sh
npm run dev
```

要在本机保留可重复启动的构建版本，先退出桌宠，再运行以下命令。之后在项目目录运行 `npm start` 即可。

```sh
npm run build
npm start
```

## 排查启动问题

- **提示缺少 Core 或 Framework**　确认 `vendor/cubism/cubism-info.yml` 存在，且 Core 和 Framework 来自同一个 5-r.5 压缩包。
- **提示缺少模型或表情**　确认原包齐全后执行 `npm run model:prepare`。这会刷新 `.local-model/` 下的生成副本，保留原始素材。再执行 `npm run doctor` 检查 19 个文件、14 个表情与外观项、参数组和纹理。
- **启动后看不到角色**　先用托盘菜单的「回到当前屏幕」。仍然不可见时，退出桌宠，执行 `npm run debug` 查看加载错误。原始 8192 × 8192 贴图占用较多内存，首次显示可能需要十几秒。

## 开发与验收

本机验证环境为 Node.js 24.18.0、npm 11.16.0、Electron 45.2.1。运行时只读取 `.local-model/pet.model3.json` 和它引用的模型资源。构建版本从 `out/model/` 读取副本，Core 和着色器随渲染页面加载。位置、大小和外观保存在 Electron 用户数据目录的 `pet.json`。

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
