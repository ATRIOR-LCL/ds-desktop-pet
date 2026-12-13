import { hit, maskBytes, maskHeight, maskWidth } from '../shared/hit-test'
import {
  app,
  BrowserWindow,
  dialog,
  globalShortcut,
  ipcMain,
  nativeTheme,
  powerMonitor,
  screen,
  type Tray
} from 'electron'
import { join } from 'node:path'
import { readFileSync, writeFileSync } from 'node:fs'
import dockIcon from '../../assets/icons/macos/icon.png?asset'
import darkDockIcon from '../../assets/icons/macos/icon-dark.png?asset'
import { openModel } from './model-files'
import { dimensions, dragPosition, home, restore, type Settings } from './position'
import { createTray, menu } from './tray'
import type { PetState, Point } from '../shared/contracts'

const debug = process.argv.includes('--pet-debug')
const wayland =
  process.platform === 'linux' &&
  app.commandLine.getSwitchValue('ozone-platform') !== 'x11' &&
  (app.commandLine.getSwitchValue('ozone-platform') === 'wayland' ||
    !!process.env.WAYLAND_DISPLAY ||
    process.env.XDG_SESSION_TYPE === 'wayland')
const local = debug || wayland
const devUrl = import.meta.env.DEV ? process.env.ELECTRON_RENDERER_URL : undefined

function start() {
  if (process.platform === 'darwin') {
    const updateDockIcon = () => app.dock?.setIcon(nativeTheme.shouldUseDarkColors ? darkDockIcon : dockIcon)
    updateDockIcon()
    nativeTheme.on('updated', updateDockIcon)
  }
  const config = join(app.getPath('userData'), 'pet.json')
  const areas = () => screen.getAllDisplays().map((d) => d.workArea)
  const current = () =>
    wayland
      ? screen.getPrimaryDisplay().workArea
      : screen.getDisplayNearestPoint(screen.getCursorScreenPoint()).workArea
  let saved: Partial<Settings> = {}
  try {
    if (!debug) saved = JSON.parse(readFileSync(config, 'utf8')) ?? {}
  } catch {
    /* first launch */
  }
  let state = restore(saved, areas(), current())
  let paused = false,
    forced = false,
    suspended = false,
    ready = false
  let drag: { at: Point; origin: Point } | undefined
  const mask = { width: maskWidth, height: maskHeight, bits: new Uint8Array(maskBytes) }
  let ignored: boolean | undefined
  let tray: Tray | undefined
  let timer: NodeJS.Timeout | undefined
  let last: Point | undefined
  const win = new BrowserWindow({
    ...(debug ? { width: 520, height: 740 } : { x: state.x, y: state.y, ...dimensions(state.scale) }),
    show: false,
    frame: debug,
    transparent: true,
    backgroundColor: '#00000000',
    alwaysOnTop: !debug,
    skipTaskbar: !debug && !wayland,
    resizable: debug,
    acceptFirstMouse: true,
    focusable: debug || wayland,
    hasShadow: false,
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      sandbox: true,
      contextIsolation: true,
      nodeIntegration: false,
      additionalArguments: [...(debug ? ['--pet-debug'] : []), ...(local ? ['--pet-local'] : [])]
    }
  })
  const web = win.webContents
  web.setWindowOpenHandler(() => ({ action: 'deny' }))
  web.on('will-navigate', (e) => e.preventDefault())
  web.session.setPermissionRequestHandler((_web, _permission, respond) => respond(false))

  function save() {
    if (debug) return
    try {
      writeFileSync(config, JSON.stringify(state))
    } catch (e) {
      console.error('保存桌宠位置失败', e)
    }
  }
  function update(patch: Partial<Settings>) {
    state = restore({ ...state, ...patch }, areas(), current())
    if (!debug) win.setBounds({ x: state.x, y: state.y, ...dimensions(state.scale) })
    save()
    sync()
    refreshMenu()
  }
  function applyHit() {
    const onPet = last && hit(mask, dimensions(state.scale), last)
    const ignore = !local && !forced && !drag && !onPet
    if (ignored === ignore) return
    ignored = ignore
    win.setIgnoreMouseEvents(ignore, ignore && process.platform !== 'linux' ? { forward: true } : {})
  }
  function poll() {
    const cursor = screen.getCursorScreenPoint()
    const [x, y] = win.getPosition()
    const point = { x: cursor.x - x, y: cursor.y - y }
    if (last?.x === point.x && last.y === point.y) return
    last = point
    applyHit()
    web.send('pet:cursor', point)
  }
  function sync() {
    if (!ready || win.isDestroyed()) return
    const hidden = !win.isVisible() || suspended
    if (hidden) {
      drag = undefined
      last = undefined
    }
    applyHit()
    web.send('pet:state', {
      paused,
      hidden,
      forced,
      hideEars: state.hideEars,
      hideTail: state.hideTail
    } satisfies PetState)
    if (timer) clearInterval(timer)
    timer = undefined
    last = undefined
    if (!hidden && !local) {
      poll()
      timer = setInterval(poll, 16)
    }
  }
  function show() {
    if (win.isVisible()) sync()
    else win.showInactive()
  }
  function reset() {
    update(home(current(), state.scale))
    show()
  }
  function buildMenu() {
    return menu(state, paused, forced, local, {
      show,
      hide: () => win.hide(),
      reset,
      update,
      pause() {
        paused = !paused
        sync()
        refreshMenu()
      },
      force() {
        forced = !forced
        sync()
        refreshMenu()
      }
    })
  }
  function refreshMenu() {
    tray?.setContextMenu(buildMenu())
  }
  function valid(event: Electron.IpcMainEvent | Electron.IpcMainInvokeEvent) {
    return !win.isDestroyed() && event.sender === web && event.senderFrame === web.mainFrame
  }
  let model: ReturnType<typeof openModel>
  ipcMain.handle('pet:read', (event, file: string) => {
    if (!valid(event)) throw Error('无效窗口')
    model ??= openModel(devUrl ? join(app.getAppPath(), '.local-model') : join(__dirname, '../model'))
    return model.read(file)
  })
  ipcMain.on('pet:ready', (e) => {
    if (!valid(e)) return
    ready = true
    sync()
  })
  ipcMain.on('pet:menu', (e) => {
    if (valid(e)) buildMenu().popup({ window: win })
  })
  ipcMain.on('pet:mask', (event, value) => {
    if (!valid(event) || !(value instanceof Uint8Array) || value.length !== maskBytes) return
    mask.bits.set(value)
    applyHit()
  })
  ipcMain.on('pet:drag', (event, phase) => {
    if (!valid(event) || wayland || !win.isVisible()) return
    const point = screen.getCursorScreenPoint()
    if (phase === 'begin' && !drag) drag = { at: point, origin: win.getBounds() }
    if (phase === 'move' && drag) {
      const { x, y } = dragPosition(drag.origin, drag.at, point)
      win.setPosition(x, y)
    }
    if (phase === 'end' && drag) {
      drag = undefined
      const { x, y } = win.getBounds()
      if (!debug && (x !== state.x || y !== state.y)) update({ x, y })
      else if (!local) {
        last = undefined
        poll()
      }
    }
    applyHit()
  })
  win.on('hide', sync)
  win.on('show', sync)
  win.on('closed', () => {
    if (timer) clearInterval(timer)
    tray?.destroy()
    globalShortcut.unregisterAll()
    app.quit()
  })
  web.on('did-start-loading', () => {
    mask.bits.fill(0)
    ready = false
    if (timer) clearInterval(timer)
    drag = undefined
    last = undefined
    applyHit()
  })
  web.on('render-process-gone', (_e, details) => {
    if (timer) clearInterval(timer)
    if (details.reason === 'clean-exit') return
    dialog.showErrorBox('大肥鱼渲染中断', details.reason)
    app.quit()
  })
  if (!debug) {
    if (process.platform === 'darwin') app.dock?.hide()
    try {
      tray = createTray()
      refreshMenu()
    } catch (err) {
      console.warn('托盘不可用', err)
    }
    const shortcut = globalShortcut.register('CommandOrControl+Alt+Shift+P', reset)
    if (!shortcut && !tray) win.setSkipTaskbar(false)
    app.on('activate', show)
    app.on('second-instance', show)
    const reposition = () => update({})
    screen.on('display-added', reposition)
    screen.on('display-removed', reposition)
    screen.on('display-metrics-changed', reposition)
    powerMonitor.on('suspend', () => {
      suspended = true
      sync()
    })
    powerMonitor.on('resume', () => {
      suspended = false
      update({})
    })
  }
  applyHit()
  win.once('ready-to-show', show)
  const load = devUrl ? win.loadURL(devUrl) : win.loadFile(join(__dirname, '../renderer/index.html'))
  load.catch((err) => {
    dialog.showErrorBox('无法启动大肥鱼', String(err))
    app.quit()
  })
}

if (!debug && !app.requestSingleInstanceLock()) app.quit()
else
  app
    .whenReady()
    .then(start)
    .catch((err) => {
      dialog.showErrorBox('大肥鱼启动失败', String(err))
      app.quit()
    })
app.on('window-all-closed', () => app.quit())
