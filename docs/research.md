# 大肥鱼 Live2D 桌宠调研

2026-12-13 · 按非官方、个人非商业原型评估，目标是 Windows、macOS、Linux。这里的“大肥鱼”指蓝发鲸鱼娘。以下为资料与文件清单核对，尚无实机测试。

## 已选方案 · Mao绒绒家园少女版

本地素材位于 `assets/live2d/deepseek-girl/大肥鱼-B站`。执行 `node scripts/prepare-model.mjs` 生成本机使用的 [.local-model/pet.model3.json](../.local-model/pet.model3.json)。保留作者原文件，工程、插图、VTS 配置不参与运行。Git 忽略原包和生成目录，发布打包应另设文件白名单。

- 原入口未注册表情，眨眼与口型组为空。脚本按 cdi3 的 174 个参数核对引用，补上左右眼和 ParamMouthOpenY，注册 14 个表情与外观开关，保留水印。注册后仍需在运行时驱动眨眼和口型。
- 15 个原始 exp3 全部使用 Add。3嘴/龇牙、O O/》《、流口水/担心嘴、O嘴/栗子嘴分别共用 PARAM_EXP2、5、7、8 的正负值。切换前淡出旧值，避免相互抵消。
- 没有 motion3 或 HitAreas。首版用 ParamBreath、ParamAngleX/Y/Z、ParamEyeBallX/Y 做呼吸、歪头和视线跟随，测试时按实际模型范围限幅。摸头用脸红，连戳用脸黑和龇牙，拖动用 X X。先用归一化区域区分头身，再结合透明度掩码。下方 Q 版动作不适用于本包。
- 单张 8192 × 8192 PNG 按 RGBA8 展开约 256 MiB，未计 mipmap。启动时检查 MAX_TEXTURE_SIZE。建议额外评测 2048 和 4096 纹理副本的清晰度与显存，原图不动。
- 包含 PSD、CMO3 和 10 张附图。未发现独立授权说明，按工房个人使用范围处理。

## 素材候选

| 入口 | 已查到的内容 | 建议 |
|---|---|---|
| [氵六青](https://space.bilibili.com/11272072) · [Q 版适配项目](https://github.com/Andersen216/dsh-whale-girl-live2d) | DS 鼠控版，第三方适配包有 8 个动作组、44 个表情与道具开关 | 备选。适配项目声明素材按 CC BY-NC-SA 4.0 分享，发布前核实授权来源及范围 |
| [Mao绒绒家园工房](https://gf.bilibili.com/item/detail/1108214047) | 少女版，页面注明个人非商业桌宠可用，免费模型与收费 L2D 工程、PSD 分开，外观以图 2 为准 | 自用验证最明确，需要重绑时再评估工程。未见打包分发许可 |
| [神宫凉子工房](https://gf.bilibili.com/item/detail/1109618072) · [视频预览](https://www.bilibili.com/video/BV1ALnw6YEGK/) | 直播公皮，需读压缩包内条款。[Coo 适配](https://github.com/FXYXL/dafeiyu-coo-figure)演示换装、分区触摸、组合表情 | 适合重视装扮的版本。适配项目扩展的动作不能当作原包自带 |
| [Cubefox 工房](https://gf.bilibili.com/item/detail/1109960049) | Q 版 VTS 模型、快捷键教程和动态 GIF | 页面明确限个人使用、禁止二次分发，排除出安装包 |
| [蓝色大肥鱼档案馆](https://fisharchive.cc/about-us) · [表情画廊](https://fisharchive.cc/previews/) | 角色立绘、Q 版和同人梗图 | 用于找构图和表情参考。用作图标、气泡或宣传图前逐张追溯作者 |
| [Kenney Interface Sounds](https://kenney.nl/assets/interface-sounds) | CC0 界面音效 | 可用于点按。喷水、冒泡可用 Web Audio 合成，默认静音。角色配音另找授权 |

工房标注免费可能附带关注、领取或付费条件。已检查用户提供的少女版本地文件。想对比其他角色比例，可参考[四套模型的桌宠项目](https://github.com/Alps-Link/deepseek-whale-Desktop-pet)，其中的许可声明仅作溯源线索。

## 备选资料 · 氵六青 Q 版接入细节

已核对第三方的 [model3.json](https://github.com/Andersen216/dsh-whale-girl-live2d/blob/main/assets/model/c_0120.model3.json)、[manifest.json](https://github.com/Andersen216/dsh-whale-girl-live2d/blob/main/assets/model/manifest.json) 和[转换脚本](https://github.com/Andersen216/dsh-whale-girl-live2d/blob/main/tools/build-model.mjs)。[本地动作与表情索引](q-whale-inventory.json)只记录名称。

- 入口引用一个 moc3、两张 PNG、物理和显示信息。眨眼组有左右眼，LipSync 组为空。语音接入前先探测实际嘴部参数和范围。Head、Body 也要核对对应 Drawable，不能仅凭名称认定可点。
- 44 项在单独的 manifest 中，包含眼镜、桌布、蛋包饭等。原始 VTS 快捷键需要映射，单独加载模型可能没有动作。导入时检查相对路径、大小写、缺失引用和参数 ID，生成独立配置并保留原件。
- 每帧从基线恢复，叠加动作、目光、表情与物理，按参数范围限幅。按脸部、手持物和服装分组处理互斥，避免 Add 每帧累积。检查动作结束后是否残留道具。

| 触发 | 建议映射 | 验收重点 |
|---|---|---|
| 无操作 | idle + 轻微视线跟随 | 离开后平滑回正，避免重复眨眼 |
| 轻点头部 | 脸红或星星眼 | 短暂显示后恢复原装扮 |
| 拖动 | 晕晕，松手后恢复 | 超过拖动阈值才开始，松手不触发轻点 |
| 双击鲸鱼 | splash | 只播放一次，确认喷水未被窗口裁切 |
| 喂蛋包饭 | 蛋包饭开关 + ketchup | 实测道具位置与遮挡，缺参数就仅切表情 |

## 桌面架构

优先 Electron，三个平台统一 Chromium 渲染，TypeScript 可以复用模型检查和行为逻辑。代价是常驻进程与包体开销。若实测超出预算，再以相同模型比较 Tauri 2 的系统 WebView，重点复测透明合成与 WebGL。已有原生图形团队或严格内存预算时再考虑 Qt + Cubism Native，需额外维护各平台窗口与渲染集成。

1. 主进程负责托盘、窗口、显示器变化、位置持久化。宠物窗透明、无边框、小尺寸，设置用独立普通窗口。通过窄接口 preload 传递光标与交互状态，渲染端关闭 Node 集成。模型仅加载本地资源，拒绝越界路径和外部脚本。
2. 渲染端从[官方 Web SDK](https://docs.live2d.com/en/cubism-sdk-manual/cubism-sdk-for-web/)和[加载示例](https://docs.live2d.com/en/cubism-sdk-manual/model-web/)起步。Core 取官方包，单独管理版本和许可。先用[官方 Haru](https://www.live2d.com/en/learn/sample/haru/)隔离窗口问题，按[样例条款](https://www.live2d.com/eula/live2d-sample-model-terms_en.html)使用。
3. 行为层只发动作、表情、注视目标等有限指令。拖动高于点按，点按高于随机待机。以后接 DeepSeek 时只允许输出白名单情绪，离线或超时回待机，无需默认读取屏幕或麦克风。
4. 交互时先试 30 fps，空闲 10–15 fps，隐藏暂停。位置按 DIP 保存并限制在工作区。命中先用粗轮廓，再按需低频更新缩小的透明度掩码，避免每帧同步回读整幅画面。拖动期间锁定鼠标接收。

### 平台验收

| 平台 | 首版策略 | 必测 |
|---|---|---|
| Windows | 透明处忽略鼠标并开启 forward，命中恢复 | 125%/150% 缩放、跨屏、管理员窗口前台时的恢复 |
| macOS | 同上，托盘提供恢复与退出 | Retina、Spaces、全屏、点击是否抢焦点 |
| Linux X11 | 全局光标位置配合命中掩码切换穿透 | 合成器开关、窗口管理器差异、托盘缺失时的恢复入口 |
| Linux Wayland | 普通小窗，窗口内跟随，菜单切换交互。保留可操作的独立恢复入口 | 不承诺全局追踪、精确定位或置顶。可另测 XWayland 兼容模式 |

[透明窗口限制](https://www.electronjs.org/docs/latest/tutorial/custom-window-styles) · [鼠标事件转发](https://www.electronjs.org/docs/latest/api/browser-window#winsetignoremouseeventsignore-options) · [置顶限制](https://www.electronjs.org/docs/latest/api/base-window) · [全局光标限制](https://www.electronjs.org/docs/latest/api/screen#screengetcursorscreenpoint)

每个平台记录系统、显示协议、GPU、缩放和模型版本。分别测空窗、待机、持续互动、隐藏各 5 分钟，对比全进程内存、CPU、GPU 和帧时间。连续穿过轮廓点击底层控件 30 次，检查误拦截和漏点。拔掉副屏、睡眠再恢复后仍能找回宠物。

## 发布前核对

- [署名记录](https://github.com/Andersen216/dsh-whale-girl-live2d/blob/main/AUTHORS.md)和[素材来源](https://github.com/Andersen216/dsh-whale-girl-live2d/blob/main/PROVENANCE.md)列出[上善无形](https://space.bilibili.com/4456176)原作、[ZipZipPipe](https://space.bilibili.com/4168597)二设、氵六青建模。保留各自署名、[许可链接](https://creativecommons.org/licenses/by-nc-sa/4.0/deed.zh)与修改说明。确认第三方标注的授权确实覆盖目标文件和分发方式，项目专属许可不能自动外推。代码和媒体分别列清单。
- 按 [Live2D 发布许可](https://www.live2d.com/en/sdk/license/)，个人及小规模企业通常有豁免，但[扩展型应用](https://www.live2d.com/en/sdk/license/expandable/)需要事前审核和特别协议。首版固定单角色。开放任意模型导入、角色商店前向 Live2D 确认分类。模型另行下载也要核对此项。
- 产品名、安装图标与宣传页避免暗示官方出品。涉及 DeepSeek 服务与品牌时核对[开放平台协议第 5 条](https://cdn.deepseek.com/policies/zh-CN/deepseek-open-platform-terms-of-service.html)。收费、广告、捆绑付费服务前重新确认角色、美术、品牌和 SDK 各项许可。

**给模型作者的询问草稿**

您好，我在做一款免费、无广告的非官方跨平台桌宠，想使用您制作的鲸鱼娘模型。请问是否允许我调整动作配置、添加交互，并将运行所需的 moc3、贴图、物理、动作和表情文件随安装包公开分发？能否同时放入公开源码仓库，以及用运行截图、录屏展示项目？不会附带 PSD 或建模工程。请告知署名格式、适用协议和需要另行联系的作者。谢谢！
