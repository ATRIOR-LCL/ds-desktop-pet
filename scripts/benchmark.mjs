import { _electron as electron } from 'playwright-core'
import { execFileSync } from 'node:child_process'
import { mkdirSync, appendFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { setTimeout as sleep } from 'node:timers/promises'

const dir = resolve('.checks')
mkdirSync(dir, { recursive: true })
const blank = resolve(dir, 'blank.cjs')
writeFileSync(
  blank,
  `
const {app,BrowserWindow}=require('electron')
app.whenReady().then(()=>{
 const w=new BrowserWindow({width:300,height:468,transparent:true,frame:false,show:false})
 w.setIgnoreMouseEvents(true)
 w.loadURL('about:blank')
 w.showInactive()
})
`
)
function gpu() {
  if (process.platform !== 'darwin') return null
  const raw = execFileSync('ioreg', ['-r', '-c', 'AGXAccelerator'], { encoding: 'utf8', maxBuffer: 32e6 })
  const match = /"Device Utilization %"=(\d+)/.exec(raw)
  return match ? Number(match[1]) : null
}
async function sample(app, page, mode) {
  const path = resolve(dir, mode + '.jsonl')
  writeFileSync(path, '')
  const metrics = () =>
    app.evaluate(({ app }) =>
      app.getAppMetrics().map(({ type, cpu, memory }) => ({
        type,
        cpu: cpu.percentCPUUsage,
        rss: memory.workingSetSize
      }))
    )
  await metrics()
  const start = Date.now()
  for (let i = 1; i <= 60; ++i) {
    await sleep(Math.max(0, start + 5000 * i - Date.now()))
    const processes = await metrics()
    const frames = mode === 'blank' ? [] : await page.evaluate(() => window.samples.splice(0))
    const row = { elapsed: Date.now() - start, processes, frames, gpu: gpu() }
    appendFileSync(path, JSON.stringify(row) + '\n')
    if (i % 12 === 0) console.log(mode, i / 12, 'min', row.elapsed, frames.length)
  }
}
const modes = process.argv.slice(2)
if (modes.includes('blank')) {
  const app = await electron.launch({ args: [blank] })
  try {
    await sample(app, await app.firstWindow(), 'blank')
  } finally {
    await app.close()
  }
}
for (const mode of modes.filter((m) => m !== 'blank')) {
  if (!['idle', 'active', 'hidden'].includes(mode)) throw Error(mode)
  const profile = resolve(dir, 'profile-' + mode)
  mkdirSync(profile, { recursive: true })
  const app = await electron.launch({ args: [process.cwd(), '--user-data-dir=' + profile], cwd: dir })
  try {
    const page = await app.firstWindow()
    page.on('pageerror', console.error)
    await page.waitForSelector('canvas[data-ready]', { timeout: 60000 })
    console.log(
      mode,
      await app.evaluate(({ BrowserWindow, app, screen }) => [
        app.getPath('userData'),
        BrowserWindow.getAllWindows()[0].getBounds(),
        screen.getPrimaryDisplay().scaleFactor
      ])
    )
    await page.evaluate(() => {
      let prev = 0
      window.samples = []
      new MutationObserver(() => {
        const now = performance.now()
        if (prev) window.samples.push(now - prev)
        prev = now
      }).observe(document.querySelector('canvas'), { attributes: true, attributeFilter: ['data-reaction'] })
    })
    if (mode === 'hidden') await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].hide())
    if (mode === 'active')
      await app.evaluate(({ BrowserWindow }) => {
        const web = BrowserWindow.getAllWindows()[0].webContents
        setInterval(() => {
          const t = performance.now() / 600
          web.send('pet:cursor', { x: 140 + Math.cos(t) * 240, y: 180 + Math.sin(t) * 210 })
        }, 33)
      })
    await sleep(2600)
    await page.evaluate(() => window.samples.splice(0))
    await sample(app, page, mode)
  } finally {
    await app.close()
  }
}
