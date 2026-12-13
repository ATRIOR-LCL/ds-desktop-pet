import type { Point } from '../../shared/contracts.ts'

const smooth = (current: number, target: number, dt: number, tau: number) =>
  target + (current - target) * Math.exp(-dt / tau)

export function gaze(point: Point, width: number, height: number): Point {
  const x = (point.x - 0.43 * width) / (0.52 * width)
  const y = (0.22 * height - point.y) / (0.4 * height)
  const strength = Math.min(1, Math.max(0, 3.8 - Math.hypot(x, y)))
  return { x: Math.tanh(x) * strength, y: Math.tanh(y) * strength }
}

export class Idle {
  private time = 0
  private nextBlink: number
  private eye = { x: 0, y: 0 }
  private head = { x: 0, y: 0 }
  private body = { x: 0, y: 0 }
  constructor(random = Math.random) {
    this.random = random
    this.nextBlink = 3 + 4 * this.random()
  }
  private random: () => number

  step(dt: number, target: Point, mouth = { open: 0, form: 0 }) {
    this.time += dt
    const elapsed = this.time - this.nextBlink
    // Quick close, short hold, slower open. Use the model's open-eye baseline.
    const closed = Math.max(0, Math.min(1, elapsed / 0.085, (0.26 - elapsed) / 0.145))
    if (elapsed >= 0.26) this.nextBlink = this.time + 3 + 4 * this.random()
    for (const axis of ['x', 'y'] as const) {
      this.eye[axis] = smooth(this.eye[axis], target[axis], dt, 0.09)
      this.head[axis] = smooth(this.head[axis], target[axis], dt, 0.23)
      this.body[axis] = smooth(this.body[axis], target[axis], dt, 0.48)
    }
    const wave = (this.time * Math.PI) / 2
    return {
      ParamBreath: 0.5 - 0.5 * Math.cos(wave),
      ParamEyeLOpen: 1 - closed,
      ParamEyeROpen: 1 - closed,
      ParamEyeBallX: 0.76 * this.eye.x,
      ParamEyeBallY: 0.68 * this.eye.y,
      ParamAngleX: 14 * this.head.x,
      ParamAngleY: 10 * this.head.y,
      ParamAngleZ: -4 * this.head.x + 1.6 * Math.sin(wave * 0.5),
      ParamBodyAngleX: 5 * this.body.x,
      ParamBodyAngleY: 3 * this.body.y,
      ParamBodyAngleZ: -2 * this.body.x + Math.sin(wave * 0.5),
      ParamMouthOpenY: mouth.open,
      ParamMouthForm: mouth.form
    }
  }
}
