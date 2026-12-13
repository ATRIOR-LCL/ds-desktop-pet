import { app, Menu, nativeImage, Tray, type MenuItemConstructorOptions } from 'electron'
import { scales, type Settings } from './position'

export function createTray() {
  const pixels = Buffer.alloc(32 * 32 * 4)
  const mac = process.platform === 'darwin'
  for (let y = 0; y < 32; y++)
    for (let x = 0; x < 32; x++) {
      const body = ((x - 12) / 11) ** 2 + ((y - 18) / 8) ** 2 <= 1
      const tail =
        (x >= 19 && x <= 26 && y >= 32 - x && y <= 23 - (x - 19)) ||
        (x >= 24 && x < 32 && y >= 6 && y <= 13 - (x - 24) * 0.6)
      if ((body || tail) && (x - 7) ** 2 + (y - 17) ** 2 > 3) {
        pixels.writeUInt32LE(mac ? 0xff000000 : 0xff4198fb, (32 * y + x) * 4)
      }
    }
  const icon = nativeImage.createFromBitmap(pixels, { width: 32, height: 32, scaleFactor: 2 })
  icon.setTemplateImage(mac)
  const tray = new Tray(icon)
  tray.setToolTip('大肥鱼 · Mao绒绒家园')
  return tray
}

export function menu(
  state: Settings,
  paused: boolean,
  forced: boolean,
  local: boolean,
  actions: {
    show(): void
    hide(): void
    reset(): void
    pause(): void
    force(): void
    update(patch: Partial<Settings>): void
  }
) {
  const items: MenuItemConstructorOptions[] = [
    { label: '显示大肥鱼', click: actions.show },
    { label: '隐藏', click: actions.hide },
    { label: '回到当前屏幕', click: actions.reset },
    { type: 'separator' },
    { label: '暂停动画', type: 'checkbox', checked: paused, click: actions.pause },
    { label: '强制交互', type: 'checkbox', checked: forced || local, enabled: !local, click: actions.force },
    {
      label: '大小',
      submenu: scales.map((scale) => ({
        label: Math.round(scale * 100) + '%',
        type: 'radio',
        checked: scale === state.scale,
        click: () => actions.update({ scale })
      }))
    },
    {
      label: '隐藏耳朵',
      type: 'checkbox',
      checked: state.hideEars,
      click: () => actions.update({ hideEars: !state.hideEars })
    },
    {
      label: '隐藏尾巴',
      type: 'checkbox',
      checked: state.hideTail,
      click: () => actions.update({ hideTail: !state.hideTail })
    },
    { type: 'separator' },
    { label: '退出', click: () => app.quit() }
  ]
  return Menu.buildFromTemplate(items)
}
