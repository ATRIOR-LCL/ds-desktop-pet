import { _electron as electron } from 'playwright-core'
import { mkdirSync, writeFileSync, readFileSync } from 'node:fs'
import { resolve, join } from 'node:path'
import { tmpdir } from 'node:os'
import assert from 'node:assert/strict'

const dir = resolve('.checks/profile-smoke')
mkdirSync(dir, { recursive: true })
const config = join(dir, 'pet.json')
writeFileSync(config, JSON.stringify({ x: 310, y: 224, scale: 1 }))
const launch = () => electron.launch({ args: [process.cwd(), '--user-data-dir=' + dir], cwd: tmpdir() })
for (const launchIndex of [0, 1]) {
  const app = await launch()
  try {
    const page = await app.firstWindow()
    page.on('pageerror', console.error)
    await page.waitForSelector('canvas[data-ready]', { timeout: 60000 })
    const setup = await app.evaluate(({ BrowserWindow, Menu, Tray, screen }) => {
      const pet = BrowserWindow.getAllWindows()[0]
      globalThis.pet = pet
      // Capture the app's actual native Menu objects without operating the user's menu bar.
      Menu.prototype.popup = function () {
        globalThis.petMenu = this
      }
      const original = Tray.prototype.setContextMenu
      Tray.prototype.setContextMenu = function (menu) {
        globalThis.trayMenu = menu
        return original.call(this, menu)
      }
      return [
        pet.getBounds(),
        pet.isAlwaysOnTop(),
        pet.webContents.getLastWebPreferences(),
        screen.getAllDisplays().map((d) => d.workArea)
      ]
    })
    console.log('桌面窗口', setup[0], setup[1], setup[3])
    assert(setup[1] && setup[2].sandbox && setup[2].contextIsolation && !setup[2].nodeIntegration)
    assert.equal(setup[0].width, launchIndex === 0 ? 300 : 375)
    if (launchIndex === 0) {
      for (const area of setup[3]) {
        const [x, y] = await app.evaluate((_, a) => {
          pet.setPosition(a.x + 50, a.y + 50)
          return pet.getPosition()
        }, area)
        await page.waitForTimeout(450)
        const [dpr, w, h] = await page.evaluate(() => {
          const canvas = document.querySelector('canvas')
          return [devicePixelRatio, canvas.width, canvas.height]
        })
        assert.equal(w, Math.round(300 * dpr))
        assert.equal(h, Math.round(468 * dpr))
        console.log('跨屏', x, y, dpr, w, h)
      }
      await app.evaluate((_, box) => pet.setBounds(box), setup[0])
      await page.waitForTimeout(500)
    }
    if (launchIndex === 1) {
      assert(JSON.parse(readFileSync(config)).hideEars)
      console.log('✓ 重启恢复大小与外观')
      continue
    }
    await page.waitForTimeout(600)
    await page.screenshot({ path: resolve('.checks/desktop-pet.png'), omitBackground: true })
    await page.evaluate(() => window.pet.openMenu())
    await page.waitForTimeout(250)
    async function action(label) {
      await app.evaluate((_, label) => {
        const menu = globalThis.trayMenu ?? globalThis.petMenu
        const items = menu.items.flatMap((item) => [item, ...(item.submenu?.items ?? [])])
        const item = items.find((i) => i.label === label)
        item.click(undefined, pet, {})
      }, label)
      await page.waitForTimeout(350)
      console.log('✓', label)
    }
    await action('暂停动画')
    await page.evaluate(() => {
      window.drawCount = 0
      new MutationObserver(() => window.drawCount++).observe(document.querySelector('canvas'), {
        attributes: true,
        attributeFilter: ['data-reaction']
      })
    })
    await page.waitForTimeout(500)
    assert.equal(await page.evaluate(() => window.drawCount), 0)
    await action('暂停动画')
    assert((await page.evaluate(() => window.drawCount)) > 0)
    await action('强制交互')
    await action('强制交互')
    await action('隐藏')
    assert(!(await app.evaluate(() => pet.isVisible())))
    await action('显示大肥鱼')
    assert(await app.evaluate(() => pet.isVisible()))
    await action('隐藏耳朵')
    await action('125%')
    assert.equal(await app.evaluate(() => pet.getBounds().width), 375)
    await action('回到当前屏幕')
    await app.evaluate(({ powerMonitor, screen }) => {
      powerMonitor.emit('suspend')
      powerMonitor.emit('resume')
      screen.emit('display-metrics-changed')
    })
    await page.waitForTimeout(450)
    assert(await app.evaluate(() => !!globalThis.trayMenu))
    const saved = JSON.parse(readFileSync(config))
    const box = await app.evaluate(() => pet.getBounds())
    assert.equal(saved.x, box.x)
    assert.equal(saved.y, box.y)
    console.log('✓ 托盘与模拟唤醒', saved)
  } finally {
    await app.close()
  }
}
