import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Idle, gaze } from '../src/renderer/pet/behavior.ts'
import { Gestures } from '../src/renderer/pet/gestures.ts'
import { mix } from '../src/renderer/pet/expressions.ts'
import type { Expression } from '../src/shared/contracts.ts'

test('一分钟呼吸、眨眼与回正，暂停期间时间不推进', () => {
  const idle = new Idle(() => 0)
  let closed = 0
  const left = gaze({ x: 0, y: 0 }, 300, 468)
  const right = gaze({ x: 299, y: 467 }, 300, 468)
  assert(left.x < 0 && left.y > 0 && right.x > 0 && right.y < 0)
  for (let i = 1; i <= 900; i++) {
    const p = idle.step(1 / 15, i <= 30 ? left : { x: 0, y: 0 })
    assert(p.ParamBreath >= 0 && p.ParamBreath <= 1)
    assert.equal(p.ParamEyeLOpen, p.ParamEyeROpen)
    if (p.ParamEyeLOpen < 0.5) closed++
    if (i % 60 === 0) assert(p.ParamBreath < 1e-6)
    if (i > 180) assert(Math.abs(p.ParamBodyAngleX) < 1e-6)
  }
  assert(closed > 15)
  const still = idle.step(0, left)
  assert.deepEqual(still, idle.step(0, left))
})
test('5 DIP 临界点、捕获取消和拖动释放', () => {
  const g = new Gestures()
  g.begin(1, { x: 50, y: -10 }, true)
  assert.equal(g.move(1, { x: 53, y: -6 }), false)
  assert.equal(g.move(2, { x: 90, y: 0 }), false)
  assert.equal(g.move(1, { x: 54, y: -6 }), true)
  assert.equal(g.move(1, { x: 50, y: -10 }), true)
  assert.deepEqual(g.expressions(10), ['X X'])
  g.end(1, 20)
  assert.deepEqual(g.expressions(21), [])
  g.begin(1, { x: 0, y: 0 }, true)
  g.move(1, { x: -6, y: 0 })
  g.cancel()
  assert.equal(g.pointer, undefined)
  assert.deepEqual(g.expressions(30), [])
})
test('轻点限头部，三连点抢占，旧超时不干扰，拖动优先', () => {
  const g = new Gestures()
  function tap(t: number, head = true) {
    g.begin(1, { x: 0, y: 0 }, head)
    g.end(1, t)
  }
  tap(0, false)
  assert.deepEqual(g.expressions(1), [])
  tap(1500)
  assert.deepEqual(g.expressions(2100), ['脸红'])
  tap(2200)
  tap(2450)
  assert.deepEqual(g.expressions(3450), ['脸黑', '龇牙'])
  assert.deepEqual(g.expressions(4050), [])
  tap(4500)
  assert.deepEqual(g.expressions(5700), [])
  tap(6000)
  g.begin(2, { x: 1, y: 0 }, true)
  g.move(2, { x: 12, y: 1 })
  assert.deepEqual(g.expressions(6050), ['X X'])
  g.end(2, 6100)
  assert.deepEqual(g.expressions(6110), [])
})
test('共享参数互斥，Add 每帧从同一基线计算，临时表情保留外观', () => {
  const expressions = new Map<string, Expression>([
    ['3嘴', { Id: 'PARAM_EXP2', Value: 1, Blend: 'Add' }],
    ['龇牙', { Id: 'PARAM_EXP2', Value: -1, Blend: 'Add' }],
    ['X X', { Id: 'PARAM_EXP6', Value: 1, Blend: 'Add' }],
    ['尾巴消失', { Id: 'Paramcol_1', Value: 2, Blend: 'Add' }]
  ])
  const selected = ['3嘴', '龇牙', '尾巴消失']
  for (let i = 0; i < 1800; i++) {
    const pose = mix(expressions, selected, [])
    assert.equal(pose.get('PARAM_EXP2'), -1)
    assert.equal(pose.get('Paramcol_1'), 2)
  }
  const drag = mix(expressions, selected, ['X X'])
  assert(!drag.has('PARAM_EXP2'))
  assert.equal(drag.get('Paramcol_1'), 2)
  assert.equal(drag.get('PARAM_EXP6'), 1)
})
