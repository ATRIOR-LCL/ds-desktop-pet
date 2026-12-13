import { test } from 'node:test'
import assert from 'node:assert/strict'
import { bounds, hit, isHead, packAlpha } from '../src/shared/hit-test.ts'
import { dragPosition, home, restore } from '../src/main/position.ts'

test('WebGL 左下原点，Retina 与不同 CSS 缩放下命中一致', () => {
  const mask = { width: 4, height: 2, bits: new Uint8Array(1) }
  const rgba = new Uint8Array(32)
  rgba[4 * 4 + 3] = 255
  rgba[3] = 31
  assert(packAlpha(mask, rgba))
  assert(!packAlpha(mask, rgba))
  for (const scale of [1, 1.25, 1.5, 2]) {
    const size = { width: 400 * scale, height: 200 * scale }
    assert(hit(mask, size, { x: 99 * scale, y: 99 * scale }))
    assert(!hit(mask, size, { x: 10, y: 120 * scale }))
    assert(!hit(mask, size, { x: -1, y: 0 }))
    assert(!hit(mask, size, { x: size.width, y: 0 }))
    assert.deepEqual(bounds(mask, size), { x: 0, y: 0, width: 100 * scale, height: 100 * scale })
  }
  assert(isHead({ x: 30, y: 15, width: 210, height: 420 }, { x: 120, y: 102 }))
  assert(!isHead({ x: 30, y: 15, width: 210, height: 420 }, { x: 120, y: 320 }))
})
test('全局位移、负坐标、跨屏和副屏拔除', () => {
  const primary = { x: 0, y: 25, width: 1400, height: 900 }
  const second = { x: -1600, y: -100, width: 1600, height: 950 }
  const position = dragPosition({ x: 50, y: 100 }, { x: 120, y: 155 }, { x: -730, y: 185 })
  assert.deepEqual(position, { x: -800, y: 130 })
  const saved = { ...position, scale: 1.25, hideEars: true, hideTail: false }
  assert.deepEqual(restore(saved, [primary, second], primary), saved)
  assert.deepEqual(restore(saved, [primary], primary), { ...saved, ...home(primary, 1.25) })
  assert.equal(restore({ x: -10, y: 600 }, [primary, second], primary).x, 0)
  assert.equal(restore({ x: -10, y: 600 }, [primary, second], primary).y, 457)
  assert.equal(restore({ scale: 0 }, [primary], primary).scale, 1)
})
