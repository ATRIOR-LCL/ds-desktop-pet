import { _electron as electron } from 'playwright-core'
import { mkdirSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { tmpdir } from 'node:os'
import assert from 'node:assert/strict'

const dir = resolve('.checks')
mkdirSync(dir, { recursive: true })
const app = await electron.launch({ args: [process.cwd(), '--pet-debug'], cwd: tmpdir() })
try {
  const errors = []
  app.on('window', (page) => {
    page.on('pageerror', (e) => errors.push(e.message))
    page.on('console', (msg) => {
      if (msg.text().startsWith('MODEL ')) writeFileSync(resolve(dir, 'model.json'), msg.text().slice(6))
      if (msg.type() === 'error') errors.push(msg.text())
    })
  })
  const page = await app.firstWindow()
  const shot = (name) => page.screenshot({ path: resolve(dir, name + '.png'), scale: 'css' })
  await page.waitForSelector('canvas[data-ready]', { timeout: 60000 })
  await page.waitForTimeout(1400)
  await shot('debug')
  assert.equal(await page.locator('option').count(), 15)
  for (let i = 1; i <= 14; i++) {
    await page.selectOption('select', { index: i })
    await page.waitForTimeout(360)
    await shot('exp' + i)
  }
  await page.click('#reset')
  assert.equal(await page.inputValue('select'), '')
  const canvas = await page.locator('canvas').boundingBox()
  const x = canvas.width * 0.45,
    y = canvas.y + canvas.height * 0.2
  async function reaction(name) {
    await page.waitForFunction((name) => document.querySelector('canvas').dataset.reaction === name, name, {
      timeout: 3500
    })
    console.log('✓', name || '回到待机')
  }
  await page.mouse.click(x, y)
  await reaction('脸红')
  await shot('blush')
  await page.mouse.click(x, y, { clickCount: 2 })
  await reaction('脸黑+龇牙')
  await shot('triple')
  await reaction('')
  await page.mouse.down()
  await page.mouse.move(x + 35, y + 60)
  await reaction('X X')
  await shot('drag')
  await page.mouse.move(-20, -20)
  await page.mouse.up()
  await reaction('')
  await page.mouse.click(x, y)
  await reaction('脸红')
  await reaction('')
  await page.click('#bg')
  await page.waitForTimeout(500)
  await shot('reset')
  assert.deepEqual(errors, [])
} finally {
  await app.close()
}
