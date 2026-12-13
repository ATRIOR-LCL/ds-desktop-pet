import type { Point } from './contracts.ts'

export interface Size {
  width: number
  height: number
}
export interface Box extends Size, Point {}
export const maskWidth = 144
export const maskHeight = 224
export const maskBytes = (maskWidth * maskHeight) / 8
export interface Mask extends Size {
  bits: Uint8Array
}

export function packAlpha(mask: Mask, rgba: Uint8Array) {
  let changed = false
  for (let i = 0; i < mask.bits.length; i++) {
    let byte = 0
    for (let bit = 0; bit < 8; bit++) {
      if (rgba[(i * 8 + bit) * 4 + 3] >= 32) byte |= 1 << bit
    }
    if (mask.bits[i] !== byte) changed = true
    mask.bits[i] = byte
  }
  return changed
}
function opaque(mask: Mask, index: number) {
  return (mask.bits[index >> 3] & (1 << (index & 7))) !== 0
}

export function hit(mask: Mask, size: Size, point: Point) {
  if (point.x < 0 || point.y < 0 || point.x >= size.width || point.y >= size.height) return false
  const x = Math.floor((point.x * mask.width) / size.width)
  const y = mask.height - 1 - Math.floor((point.y * mask.height) / size.height)
  return opaque(mask, y * mask.width + x)
}

export function bounds(mask: Mask, size: Size): Box | undefined {
  let left = mask.width,
    top = mask.height,
    right = -1,
    bottom = -1
  for (let i = 0; i < mask.width * mask.height; i++) {
    if (!opaque(mask, i)) continue
    const x = i % mask.width
    const y = mask.height - 1 - Math.floor(i / mask.width)
    left = Math.min(left, x)
    top = Math.min(top, y)
    right = Math.max(right, x)
    bottom = Math.max(bottom, y)
  }
  if (right < 0) return
  const dx = size.width / mask.width,
    dy = size.height / mask.height
  return { x: left * dx, y: top * dy, width: (right + 1 - left) * dx, height: (bottom + 1 - top) * dy }
}

export function isHead(box: Box, p: Point) {
  const x = (p.x - box.x) / box.width
  const y = (p.y - box.y) / box.height
  return x >= 0.05 && x <= 0.77 && y >= 0 && y <= 0.29
}
