import type { Point } from '../shared/contracts.ts'

export type Area = Point & { width: number; height: number }
export type Settings = Point & { scale: number; hideEars: boolean; hideTail: boolean }
export const scales = [0.75, 1, 1.25, 1.5]
export function dimensions(scale: number) {
  return { width: Math.round(300 * scale), height: Math.round(468 * scale) }
}
export function home(area: Area, scale: number) {
  const { width, height } = dimensions(scale)
  return {
    x: Math.max(area.x, area.x + area.width - width - 20),
    y: Math.max(area.y, area.y + area.height - height - 8)
  }
}
export function restore(saved: Partial<Settings>, areas: Area[], fallback: Area): Settings {
  const scale = scales.find((s) => s === saved.scale) ?? 1
  const { width, height } = dimensions(scale)
  const point =
    Number.isSafeInteger(saved.x) && Number.isSafeInteger(saved.y)
      ? { x: saved.x!, y: saved.y! }
      : home(fallback, scale)
  const overlap = (a: Area) =>
    Math.max(0, Math.min(point.x + width, a.x + a.width) - Math.max(point.x, a.x)) *
    Math.max(0, Math.min(point.y + height, a.y + a.height) - Math.max(point.y, a.y))
  const best = areas.reduce((a, b) => (overlap(a) > overlap(b) ? a : b), fallback)
  const area = overlap(best) ? best : fallback
  const origin = overlap(best) ? point : home(area, scale)
  return {
    x: Math.max(area.x, Math.min(origin.x, area.x + area.width - width)),
    y: Math.max(area.y, Math.min(origin.y, area.y + area.height - height)),
    scale,
    hideEars: saved.hideEars === true,
    hideTail: saved.hideTail === true
  }
}
export function dragPosition(origin: Point, start: Point, now: Point) {
  return { x: origin.x + now.x - start.x, y: origin.y + now.y - start.y }
}
