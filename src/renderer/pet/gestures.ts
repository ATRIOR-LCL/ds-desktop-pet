import type { Point } from '../../shared/contracts.ts'

export class Gestures {
  private press?: { id: number; at: Point; head: boolean }
  private taps: number[] = []
  private until = 0
  private reaction: string[] = []
  dragging = false
  get pointer() {
    return this.press?.id
  }

  begin(id: number, at: Point, head: boolean) {
    if (this.press) return false
    this.press = { id, at, head }
    return true
  }

  move(id: number, at: Point) {
    if (!this.press || this.press.id !== id) return false
    const start = this.press.at
    if (Math.hypot(at.x - start.x, at.y - start.y) > 5) {
      this.dragging = true
      this.until = 0
      this.taps = []
    }
    return this.dragging
  }

  end(id: number, now: number) {
    if (!this.press || this.press.id !== id) return
    if (!this.dragging) {
      this.taps = this.taps.filter((t) => now - t <= 1000)
      this.taps.push(now)
      if (this.taps.length >= 3) {
        this.taps = []
        this.reaction = ['脸黑', '龇牙']
        this.until = now + 1600
      } else if (this.press.head && (now >= this.until || this.reaction.length < 2)) {
        this.reaction = ['脸红']
        this.until = now + 1200
      }
    }
    this.press = undefined
    this.dragging = false
  }

  cancel() {
    this.press = undefined
    this.taps = []
    this.dragging = false
    this.until = 0
  }

  expressions(now: number) {
    if (this.dragging) return ['X X']
    return now < this.until ? this.reaction : []
  }
}
