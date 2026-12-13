# DeepSeek 大肥鱼 Live2D 桌宠实现与开发交接

2026-12-13 · 项目目录 `/Users/jinhaowu/GitHub/ds-desktop-pet`

> 本文保留开发前的方案与验收条件。当前源码的首次启动步骤见 [CONTRIBUTING.md](../CONTRIBUTING.md)，支持直接从 `share/` 读取本地 ZIP。

## 1. 新窗口从这里开始

用户已选定 **Mao绒绒家园 · 少女版**，本地已有运行模型和工程文件。目标是在 macOS、Windows 和 Linux 上运行离线桌宠。建议先在当前 Apple Silicon Mac 上打通真实模型渲染，再做桌面交互。以下技术选型和数值是开发建议，可根据实测调整。

**首个可交付版本**应能通过一条开发命令启动。屏幕右下角出现透明背景的少女版大肥鱼，会呼吸、眨眼、看向鼠标。轻点有表情，按住能拖动，松手后回到待机。透明区域可以操作下层窗口，托盘能找回、隐藏和退出。重启恢复位置。整个过程不依赖 API Key。

当前只有素材、准备脚本和调研文档。尚无 Git 仓库、package.json、Cubism SDK、Electron 应用或渲染测试。不要用脚手架清空现有目录。先阅读 [准备脚本](../scripts/prepare-model.mjs) 和 [调研记录](research.md)。调研里的 Q 版清单、喷水、自拍、喂饭动作属于另一套模型。

### 第一次操作

在项目根目录执行以下已有命令。本机记录为 Node.js 24.18.0、npm 11.16.0。

```sh
pwd
node --version
npm --version
node scripts/prepare-model.mjs
node -e "const m = require('./.local-model/pet.model3.json'); console.log(m.Groups, m.FileReferences.Expressions.map(e => e.Name))"
```

预期得到 14 个条目，EyeBlink 含左右眼，LipSync 含嘴部开合。若缺原始目录，先检查本机已有副本，避免覆盖现有工程。脚本只复制和改写输出目录中的文件，不清理旧文件，运行时仅加载清单引用的文件。

## 2. 资源与依赖

| 路径 | 用途 |
|---|---|
| `assets/live2d/deepseek-girl/大肥鱼-B站/` | 原始运行包。原入口没有注册表情，两个参数组为空 |
| `assets/live2d/deepseek-girl/工程/` | PSD 和 CMO3 源工程，首版无需编辑 |
| `assets/live2d/deepseek-girl/插图表情包/` | 10 张附图，暂不加载 |
| `.local-model/pet.model3.json` | 应用唯一模型入口。以所在目录为基准解析所有引用 |
| `.gitignore` | 已忽略上述素材、压缩包和生成目录。新增依赖、构建输出、私有 SDK 后补充忽略规则 |

**首要依赖是 Cubism Core。** 采用 Electron、electron-vite、TypeScript、Canvas WebGL 和官方 Cubism SDK for Web。宠物窗直接使用 Canvas，设置面板可以后续再引入 React。先检查本机是否已有 SDK。按[官方说明](https://docs.live2d.com/en/cubism-sdk-manual/cubism-sdk-for-web/)取得 Web SDK，使用同版 Core、Framework 和 [CubismWebSamples](https://github.com/Live2D/CubismWebSamples)。示例仓库不含 Core。记录 SDK 版本和实际目录，固定依赖及锁文件，离线加载本地 Core。

建议开发时把 SDK 放在已忽略的 `vendor/cubism/`，保留包内 Core 和 Framework 布局。构建时显式复制所需 Core 脚本并配置 Framework 源码别名，确保 Core 先于依赖它的模块执行。检查开发和构建产物的路径。若下载要求用户亲自接受协议，说明具体缺口，同时完成模型校验、窗口、输入与状态机测试。占位图只能验证窗口。

**授权边界**按[工房商品说明](https://gf.bilibili.com/item/detail/1108214047)暂作个人非商业使用。保留作者水印。不要上传模型、工程或 SDK 到公开仓库。打包使用白名单，公开发布前单独核实模型、品牌与 [SDK 发布许可](https://www.live2d.com/en/sdk/license/)。首版固定单角色。

## 3. 推荐工程结构和接口

下列路径与 npm 命令均待创建。优先实现最短渲染路径，随后按职责拆分。

```text
src/
  main/       index.ts, pet-window.ts, tray.ts, model-files.ts, position.ts
  preload/    index.ts
  shared/     contracts.ts
  renderer/
    index.html, main.ts
    live2d/   runtime.ts, model.ts, parameters.ts
    pet/      behavior.ts, hit-test.ts, gestures.ts
tests/        model-files.test.ts, behavior.test.ts, coordinates.test.ts
```

| 待实现命令 | 契约 |
|---|---|
| `npm run model:prepare` | 调用已有脚本 |
| `npm run doctor` | 分别报告 Core、Framework、模型引用、参数组和纹理尺寸，缺项给出修复路径 |
| `npm run dev` | 启动前检查依赖，首次缺生成目录时从本地原包准备 |
| `npm run typecheck`、`npm test` | 检查主进程、预加载和渲染端类型，运行无需 GPU 的测试 |
| `npm run build` | 构建本地应用并验证资源加载路径，公开发布另行处理 |

主进程维护窗口、托盘、显示器、位置和模型文件访问。预加载通过 contextBridge 暴露窄接口。启用 contextIsolation 和 sandbox，关闭 nodeIntegration。建议接口如下。

```ts
type Point = { x: number; y: number }
interface PetBridge {
  readModelFile(relativePath: string): Promise<ArrayBuffer>
  onCursor(listener: (localDip: Point) => void): () => void
  setInteractive(enabled: boolean): void
  drag(phase: 'begin' | 'move' | 'end'): void
  onPaused(listener: (paused: boolean) => void): () => void
}
```

- 主进程先读取固定入口，将入口和引用的相对路径组成允许列表。校验发送窗口、真实路径和目录边界，拒绝绝对路径、越界、符号链接逃逸和未引用文件。IPC 不暴露通用文件读取或任意频道。
- 传输二进制时按实际字节范围取 ArrayBuffer。JSON 使用 UTF-8，PNG 由渲染端解码。始终保留中文、空格和符号，避免按空格拆分表情名。
- 开发态从项目根定位资源。本地构建显式配置资源目录，例如 `process.resourcesPath` 下的专用目录，避免依赖启动工作目录。模型缺失时保留托盘与错误提示，避免出现无法退出的透明窗。

## 4. 开发顺序与完成条件

### M1 · 看见真实模型

1. 先建普通可见调试窗，提供棋盘格背景、轮廓框、帧率和加载错误。初始化 WebGL 透明画布，检查 MAX_TEXTURE_SIZE。按官方样例初始化 Framework，加载 moc3、纹理、物理和表情，绑定纹理并绘制。
2. 原贴图为 8192 × 8192，RGBA8 展开约 256 MiB，未计 mipmap、解码和上传副本。先验证原图。设备不支持或内存过高时，离线生成等比例 4096 或 2048 副本，分别约 64 或 16 MiB，同步更新派生入口，保留原图。检查发丝边缘和透明混合。
3. 根据实际模型可见范围居中缩放，保留耳朵、尾巴和摆动余量。逻辑尺寸与绘图缓冲分离，缓冲尺寸按设备像素比调整。窗口或显示器变化后重算投影和命中变换。
4. 提供开发模式表情选择器和重置按钮，逐项检查 14 个开关。记录模型实际参数范围、默认值和截图。窗口销毁时取消动画循环、监听和定时器，释放模型与 GPU 资源。

**通过条件**为离线启动可见正确角色，背景可切换透明，缩放无明显裁切，表情能复位。若黑屏，依次检查 Core 加载顺序、moc3 兼容性、纹理上限、文件路径、视口和投影。

### M2 · 让角色自然待机

本包有 174 个 cdi3 参数条目，未提供 motion3，也没有 HitAreas。需要程序驱动。下表来自本地 VTube Studio 映射，作为调试参考。以 Core 实际返回的最小、最大和默认值为准。

| 行为 | 参数 | 调试要点 |
|---|---|---|
| 呼吸 | ParamBreath | 参考 0～1，周期先试 4 秒 |
| 眨眼 | ParamEyeLOpen、ParamEyeROpen | VTS 输出约 0～1.9，睁眼回到实际基线。间隔随机 3～7 秒 |
| 注视 | ParamEyeBallX、ParamEyeBallY | VTS 横向为 1 到 -1。屏幕输入方向单独校准 |
| 转头 | ParamAngleX/Y/Z | VTS 约 ±30，待机跟随先用小幅度 |
| 身体 | ParamBodyAngleX/Y/Z | VTS 约 ±10，跟随比头部慢 |
| 嘴部 | ParamMouthOpenY、ParamMouthForm | 口型开合参考 0～2.1，首版保留接口 |

每帧从稳定基线开始，依次计算呼吸、注视、眨眼和临时表情，应用物理后更新模型并绘制。选择 SDK 表情管理器或自行混合其中一种，避免重复叠加。使用真实时间差做平滑，恢复显示时重置计时。交互先用 30 fps，待机 12～15 fps，隐藏时暂停，避免同时运行两套渲染循环。

**通过条件**为静置一分钟无参数漂移，鼠标移向四角时方向自然，移开后平滑回正，隐藏再显示不跳变。

### M3 · 触摸、拖拽与表情

原包 15 项 exp3 均为 Add，准备脚本排除了水印控制项。下表是其余 14 项的实际映射。共享参数的两个方向必须互斥。

| 参数 | 正值 | 负值 |
|---|---|---|
| PARAM_EXP1 | 口型切换 +1 | — |
| PARAM_EXP2 | 3嘴 +1 | 龇牙 -1 |
| PARAM_EXP3 | 脸黑 +1 | — |
| PARAM_EXP4 | 脸红 +1 | — |
| PARAM_EXP5 | O O +1 | 》《 -1 |
| PARAM_EXP6 | X X +1 | — |
| PARAM_EXP7 | 流口水 +1 | 担心嘴 -1 |
| PARAM_EXP8 | O嘴 +1 | 栗子嘴 -1 |
| Paramcol_1 | 尾巴消失 +2 | — |
| Paramcol_2 | 耳朵消失 +1 | — |

建议以独立的手势状态和表情状态管理交互。拖动优先于点击，点击优先于随机待机。耳朵、尾巴等长期外观独立保存，临时表情结束后恢复此前外观。

| 输入 | 建议行为 | 验收 |
|---|---|---|
| 轻点头部 | 脸红约 1.2 秒 | 结束后恢复 |
| 1 秒内连点 3 次 | 脸黑与龇牙 | 覆盖上一次轻点，旧计时器不能清掉新表情 |
| 按下后移动超过 5 DIP | 拖窗并显示 X X | 松手不触发轻点 |
| 指针取消、丢失捕获或窗口隐藏 | 结束拖动 | 不遗留穿透锁或卡住的表情 |

按下时捕获指针并记录全局光标与窗口原点。移动时始终用初始原点加全局位移，避免窗口移动导致局部坐标反馈。拖动期间强制接收输入，释放后立即重新命中检测。

### M4 · 真正挂到桌面

- 调试完成后切换为透明、无边框、置顶的小窗，初始宽度建议 300 DIP，高度由构图决定。托盘提供显示、隐藏、重置到当前屏幕、暂停、强制交互和退出。启动时避免抢焦点。
- 在支持的平台由主进程轮询全局光标，减去窗口左上角得到局部 DIP。按画布 CSS 尺寸映射到命中掩码，注意 WebGL 像素原点方向。通过同一投影计算可见范围和头部区域。先用实测轮廓排查坐标，再低频刷新小尺寸 alpha 掩码，避免每帧读取整张画布。
- 命中鱼身时恢复输入，透明处调用 setIgnoreMouseEvents(true)。仅在状态变化时发 IPC。穿透期间仍要能检测鼠标重新进入。macOS 和 Windows 可辅助使用 forward，不能单靠渲染端 mousemove 恢复交互。
- 将窗口位置和缩放保存在 userData。恢复时使用显示器 workArea，允许副屏负坐标，屏幕移除后把窗口拉回可见区域。无托盘环境提供快捷键或普通控制窗恢复。
- Linux X11 单独验证合成器和全局光标。原生 Wayland 下若全局光标不可用，使用可交互小窗、窗口内跟随和系统拖动，默认关闭自动穿透。明确记录置顶、定位等限制。

参考 [Electron 窗口行为](https://www.electronjs.org/docs/latest/api/browser-window)、[屏幕坐标](https://www.electronjs.org/docs/latest/api/screen)、[透明窗口](https://www.electronjs.org/docs/latest/tutorial/custom-window-styles)。

## 5. 回归测试与交付

开发过程中按里程碑回填结果。未运行的平台标记为待测。

- [ ] 自动化校验生成入口的每个引用、14 个唯一名称、眨眼和口型组、中文路径、目录越界及缺文件报错。
- [ ] 使用模拟时钟测试表情互斥、连击抢占、拖动阈值、取消恢复、持续运行无 Add 漂移。覆盖 Retina、负坐标和跨屏位置修正。
- [ ] macOS 实机验证真实模型。沿轮廓反复移入移出，在透明区点击下层控件 30 次，记录误拦截和漏点。拖动出窗再松手，验证能恢复。
- [ ] 重启、切换显示器、休眠唤醒、隐藏与退出。检查缩放、位置恢复、托盘找回及孤立进程。
- [ ] 分别记录空窗、待机、互动、隐藏各 5 分钟的全进程 CPU、内存、GPU 和帧时间。注明设备、纹理尺寸和采样方式。
- [ ] Windows 检查 125% 和 150% 缩放，Linux 分开记录 X11 与 Wayland。构建后在非项目目录启动，检查离线资源路径。
- [ ] 更新 README，列出 SDK 获取与放置方式、启动命令、已测平台、实测结果、已知问题。附本地截图或录屏，不公开上传素材。

首版通过后再考虑 DeepSeek 对话、口型同步、语音和自动更新。聊天能力通过有限的情绪指令接入行为层，默认离线仍可完成所有核心交互。
