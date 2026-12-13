import type { PetState, Point } from '../shared/contracts'
import { mix } from './pet/expressions'
import { Gestures } from './pet/gestures'
import { gaze, Idle } from './pet/behavior'
import { bounds, hit, isHead, type Box } from '../shared/hit-test'
import { makeMask } from './live2d/mask'
import { CubismFramework } from '@framework/live2dcubismframework'
import { PetModel } from './live2d/model'

const canvas = document.querySelector('canvas')!
const select = document.querySelector('select')!
const output = document.querySelector('output')!
const checker = document.querySelector('main')!
const debug = window.pet.debug
const controls = new AbortController()
const options = { signal: controls.signal }
let frame = 0
let model: PetModel | undefined
function fail(error: unknown) {
  cancelAnimationFrame(frame)
  console.error(error)
  const msg = document.querySelector('aside')!
  msg.hidden = false
  msg.textContent = '加载失败 · ' + String(error) + '。请运行 npm run doctor 检查本地资源。'
}
async function start() {
  if (window.pet.local && !debug) document.querySelector('nav')!.hidden = false
  window.addEventListener(
    'contextmenu',
    (e) => {
      e.preventDefault()
      window.pet.openMenu()
    },
    options
  )
  document.querySelector('nav button')!.addEventListener('click', () => window.pet.openMenu(), options)
  if (debug) {
    document.querySelector('header')!.hidden = false
    checker.classList.add('checker')
    document.querySelector('#reset')!.addEventListener('click', () => (select.value = ''), options)
    const bg = document.querySelector('#bg')!
    bg.addEventListener(
      'click',
      () => (bg.textContent = checker.classList.toggle('checker') ? '透明背景' : '棋盘背景'),
      options
    )
  }
  const gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false })
  if (!gl) throw Error('WebGL 2 不可用')
  canvas.addEventListener(
    'webglcontextlost',
    (e) => {
      e.preventDefault()
      fail('图形上下文已丢失，等待恢复')
    },
    options
  )
  canvas.addEventListener('webglcontextrestored', () => location.reload(), options)
  if (!globalThis.Live2DCubismCore || !CubismFramework.startUp()) throw Error('Core 初始化失败')
  CubismFramework.initialize()
  const pet = new PetModel(gl)
  model = pet
  await pet.init()
  for (const name of pet.expressions.keys()) select.add(new Option(name, name))
  const sampler = makeMask(gl)
  controls.signal.addEventListener('abort', sampler.dispose)
  let prev = 0,
    since = performance.now(),
    frames = 0,
    sampled = 0
  const outline = document.querySelector<HTMLElement>('#bounds')!
  let started = performance.now()
  let ready = false
  const idle = new Idle()
  let target = { x: 0, y: 0 }
  let activeUntil = 0
  let state: PetState = { paused: false, hidden: false, hideEars: false, hideTail: false, forced: false }
  function look(point: Point) {
    target = gaze(point, canvas.clientWidth, canvas.clientHeight)
    if (target.x || target.y) activeUntil = performance.now() + 1200
  }
  if (window.pet.local) {
    canvas.addEventListener('pointermove', (e) => look({ x: e.offsetX, y: e.offsetY }), options)
    canvas.addEventListener(
      'pointerleave',
      () => {
        target = { x: 0, y: 0 }
      },
      options
    )
  } else controls.signal.addEventListener('abort', window.pet.onCursor(look))
  let box: Box | undefined
  const gestures = new Gestures()
  const globalPoint = (e: PointerEvent) => ({ x: e.screenX, y: e.screenY })
  const size = () => ({ width: canvas.clientWidth, height: canvas.clientHeight })
  canvas.addEventListener(
    'pointerdown',
    (e) => {
      const point = { x: e.offsetX, y: e.offsetY }
      if (!box || e.button !== 0 || (!state.forced && !hit(sampler.mask, size(), point))) return
      if (!gestures.begin(e.pointerId, globalPoint(e), isHead(box, point))) return
      canvas.setPointerCapture(e.pointerId)
      window.pet.drag('begin')
      activeUntil = performance.now() + 1200
    },
    options
  )
  canvas.addEventListener(
    'pointermove',
    (e) => {
      if (gestures.move(e.pointerId, globalPoint(e))) window.pet.drag('move')
    },
    options
  )
  canvas.addEventListener(
    'pointerup',
    (e) => {
      if (gestures.pointer !== e.pointerId) return
      if (gestures.move(e.pointerId, globalPoint(e))) window.pet.drag('move')
      gestures.end(e.pointerId, performance.now())
      window.pet.drag('end')
    },
    options
  )
  function cancel() {
    const id = gestures.pointer
    gestures.cancel()
    if (id === undefined) return
    if (canvas.hasPointerCapture(id)) canvas.releasePointerCapture(id)
    window.pet.drag('end')
  }
  for (const event of ['lostpointercapture', 'pointercancel'] as const) {
    canvas.addEventListener(
      event,
      (e) => {
        if (e.pointerId === gestures.pointer) cancel()
      },
      options
    )
  }
  function restart() {
    if (!ready) started = performance.now()
    prev = 0
    sampled = 0
    cancelAnimationFrame(frame)
    if (state.hidden || document.hidden || gl!.isContextLost()) {
      cancel()
      return
    }
    frame = requestAnimationFrame(tick)
  }
  controls.signal.addEventListener(
    'abort',
    window.pet.onState((next) => {
      if (next.paused !== state.paused || next.hidden) cancel()
      state = next
      restart()
    })
  )
  document.addEventListener('visibilitychange', restart, options)
  window.addEventListener('resize', restart, options)
  function tick(now: number) {
    if (now - prev < (now < activeUntil || gestures.dragging ? 32 : 65) && prev) {
      frame = requestAnimationFrame(tick)
      return
    }
    const w = Math.round(canvas.clientWidth * devicePixelRatio)
    const h = Math.round(canvas.clientHeight * devicePixelRatio)
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w
      canvas.height = h
      pet.resize()
    }
    const dt = state.paused ? 0 : prev ? Math.min((now - prev) / 1000, 0.1) : 1 / 60
    const pose = idle.step(dt, target)
    const reaction = gestures.expressions(now)
    const appearance = [select.value]
    if (state.hideEars) appearance.push('耳朵消失')
    if (state.hideTail) appearance.push('尾巴消失')
    pet.draw(dt, pose, mix(pet.expressions, appearance, reaction))
    canvas.dataset.reaction = reaction.join('+')
    if (debug) canvas.dataset.pose = JSON.stringify(pose)
    if (!sampled || now - sampled > 120) {
      const changed = sampler.update()
      if (changed && !window.pet.local) window.pet.setMask(sampler.mask.bits)
      sampled = now
      box = bounds(sampler.mask, size())
      if (box) {
        ready = true
        canvas.dataset.ready = 'true'
        if (debug)
          Object.assign(outline.style, {
            left: box.x + 'px',
            top: box.y + 'px',
            width: box.width + 'px',
            height: box.height + 'px'
          })
      }
      if (!ready && now - started > 15000) {
        return fail('未检测到角色，请检查 WebGL 着色器和投影')
      }
    }
    if (!state.paused || !ready) frame = requestAnimationFrame(tick)
    prev = now
    frames++
    if (debug && now - since >= 1000) {
      output.textContent = Math.round((frames * 1000) / (now - since)) + ' fps · ' + devicePixelRatio + '×'
      since = now
      frames = 0
    }
  }
  restart()
}
window.addEventListener(
  'pagehide',
  () => {
    controls.abort()
    cancelAnimationFrame(frame)
    model?.release()
    if (CubismFramework.isInitialized()) CubismFramework.dispose()
  },
  { once: true }
)
start().catch(fail)
