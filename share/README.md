# 本地资源入口

把自己取得的两份 ZIP 直接放在这个目录。无需解压，也无需付费源工程。

- [Mao绒绒家园 · 少女版免费模型](https://gf.bilibili.com/item/detail/1108214047)，例如 `01大肥鱼.zip`。
- [Live2D Cubism SDK for Web 5-r.5](https://www.live2d.com/en/sdk/download/web/)，请阅读并同意官方许可后下载 `CubismSdkForWeb-5-r.5.zip`。

回到项目根目录执行 `npm ci` 和 `npm run dev`。已安装依赖时可直接运行后一条命令。

## 放置规则

每类只放一份 ZIP。也可以将模型 ZIP 放入 `share/model/`，将 SDK ZIP 放入 `share/sdk/`。已解压的模型可放在 `share/model/大肥鱼-B站/`。需要在本机保管 PSD、CMO3 时可使用 `share/source/`，启动脚本不会读取该目录。

启动时优先复用已准备的资源。更换模型包后，在根目录运行 `npm run model:prepare`。详细步骤见 [CONTRIBUTING.md](../CONTRIBUTING.md)。

Git 只跟踪本说明文件。请不要通过强制添加文件等方式提交本地素材。
