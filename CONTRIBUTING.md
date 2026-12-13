# 参与开发大肥鱼桌宠

从仓库克隆代码后，需要自己准备 **少女版运行模型** 和 **Live2D Web SDK**。两份 ZIP 放入 `share/` 即可，无需手动解压、修改模型或购买 PSD 和 CMO3 工程。运行桌宠无需 DeepSeek API Key。

## 第一次启动

### 1. 安装依赖

安装 Node.js 24，使用随附的 npm。在克隆得到的项目根目录执行以下命令。

```sh
node --version
npm ci
```

首次安装依赖和获取 Electron 可执行文件需要网络。电脑需支持 WebGL 2，最大纹理尺寸至少为 8192。已在 Apple Silicon Mac 上验证，Windows 和 Linux 仍待实机验证。

### 2. 放入两份压缩包

| 文件 | 获取方式 |
| --- | --- |
| `01大肥鱼.zip` | 前往 [Mao绒绒家园工房](https://gf.bilibili.com/item/detail/1108214047)，选择少女版的「免费模型」。包内应有 `大肥鱼.model3.json` 和同目录下的 `EXP/` |
| `CubismSdkForWeb-5-r.5.zip` | 在 [Live2D 官方下载页](https://www.live2d.com/en/sdk/download/web/) 阅读并同意许可后下载 **Cubism 5 SDK for Web R5**，保留原文件名和原始 ZIP |

放好后，目录结构如下。

```text
ds-desktop-pet/
├── package.json
└── share/
    ├── README.md
    ├── 01大肥鱼.zip
    └── CubismSdkForWeb-5-r.5.zip
```

仓库只跟踪 `share/README.md`。请使用自己有权使用的素材。脚本只读取本地 ZIP，不代为下载模型或接受 SDK 许可。

### 3. 启动桌宠

```sh
npm run dev
```

首次运行会自动校验并解压 SDK，识别模型目录，生成运行副本，补齐眨眼和口型组，注册 14 个表情与外观开关，然后检查 Electron 并启动。首次加载可能需要十几秒。看到屏幕右下角的角色后，移动鼠标、轻点头部，再试着拖动她。右键角色或点击鲸鱼托盘图标，选择「退出」即可结束运行。

想先检查环境，可运行 `npm run setup`，它会完成同样的准备工作并在打开窗口前结束。准备完成后，日常开发只需 `npm run dev`。

## 已有素材与更新

- **已有运行副本**　启动时优先复用 `.local-model/` 和 `vendor/cubism/`。这两个目录独立检查，已有的内容不会自动替换。只换 ZIP 不会更新现有副本。
- **已有解压模型**　没有 ZIP 时，脚本依次查找 `share/model/`、`share/model/大肥鱼-B站/`、`assets/live2d/deepseek-girl/大肥鱼-B站/` 下的 `大肥鱼.model3.json`。保留同目录内的贴图、物理、显示信息和 EXP 文件夹。
- **更新模型**　先退出桌宠，在 `share/` 留下要使用的模型 ZIP，再执行 `npm run model:prepare`。脚本会先校验新副本，再将旧副本保留在 `.checks/previous-*/model/`。用 `npm run doctor` 复查。使用构建版时还要重新构建。
- **手动安装 SDK**　将官方 5-r.5 完整解压到 `vendor/cubism/`，让 Core、Framework、Samples 和 cubism-info.yml 直接位于该目录。自动安装只接受已核对 SHA-256 的官方原包。若校验失败，请先从官网下载并确认来源。

## 排查启动问题

| 现象 | 处理方式 |
| --- | --- |
| 找不到模型或有多份 ZIP | 检查 [share 放置说明](share/README.md)，只保留一份少女版模型包，确认没有把 ZIP 再压缩一层 |
| 找不到 Core、Framework 或版本不符 | 检查是否选用了 Web 5-r.5。已有不完整的 `vendor/cubism/` 时先将它移出项目备份，再执行 `npm run setup` |
| 缺少模型文件或表情 | 检查原包是否完整，运行 `npm run model:prepare`。正常结果为 19 个模型文件、14 个表情与外观项、一张 8192 × 8192 贴图 |
| Electron 下载失败 | 检查网络或代理，恢复连接后重试 `npm run setup`。无需全局安装 Electron |
| 看不到角色 | 从托盘选择「回到当前屏幕」。仍有问题时退出后执行 `npm run debug`，查看棋盘格窗口里的加载错误 |

## 修改和验证

主进程、窗口与托盘在 `src/main/`，隔离的桌面接口在 `src/preload/`，Live2D 渲染与交互在 `src/renderer/`。资源准备脚本位于 `scripts/`。修复问题时，请尽量在 `tests/` 中补充能复现问题的测试。

提交前，在已完成准备的环境运行以下命令。

```sh
npm run doctor
npm test
npm run typecheck
npm run build
```

涉及窗口或交互的修改，请再按[调试与验收指南](docs/setup.md)运行对应的实窗测试。在合并请求中说明变更、复现步骤、测试平台和未验证的部分。

提交前用 `git status --short` 和 `git diff --cached --stat` 核对文件。不要强制添加模型、SDK、源工程、构建结果、截图或本地采样文件。保持作者水印，公开分发前另行确认相关授权。
