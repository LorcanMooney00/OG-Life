import { eyeAt, type Aim } from './eyes'
import type { Point } from './geometry'
import { isRich } from './light/rich'

/** What the scene is drawn on: how large and how sharp it is, and from where one looks at it. */
export class Canvas implements Aim {
  readonly canvas = document.createElement('canvas')
  width = 0
  height = 0
  /** Distance from the reader to the page. */
  eye = 2000
  /** How the reader looks at the room. */
  turned = 0
  lens = 1
  aside = 0
  low = 0
  private ratio = 1
  private slow = 0
  private isStill = false

  protected light: boolean

  constructor(light: boolean) {
    this.light = light
  }

  resize(width: number, height: number) {
    this.width = width
    this.height = height
    this.eye = eyeAt(width, height)
    // Their screens have more dots than others, and the room looked soft on those.
    const most = isRich ? 3 : 2
    const budget = this.light ? 1.9e6 : 3.6e6
    const ratio =
      (this.isStill ? 1 : this.ratio) *
      Math.min(devicePixelRatio, most, Math.sqrt(budget / (width * height)))
    const w = Math.round(width * ratio)
    const h = Math.round(height * ratio)
    if (this.canvas.width !== w) this.canvas.width = w
    if (this.canvas.height !== h) this.canvas.height = h
  }

  /**
   * Draws at a size and a sharpness of its own, whatever the screen is like. The
   * canvas is empty after it, so what is on show has to be drawn again.
   */
  apart<T>(width: number, height: number, sharp: number, draw: () => T): T {
    const { canvas } = this
    const had = [this.width, this.height, canvas.width, canvas.height] as const
    const size = (...[wide, high, w, h]: typeof had) => {
      this.width = wide
      this.height = high
      this.eye = eyeAt(wide, high)
      canvas.width = w
      canvas.height = h
    }
    size(width, height, Math.round(width * sharp), Math.round(height * sharp))
    try {
      return draw()
    } finally {
      size(...had)
    }
  }

  /** Trade a little sharpness for smooth motion on slower devices. */
  pace(frame: number) {
    this.slow = frame > 23 ? this.slow + 1 : Math.max(0, this.slow - 0.5)
    if (this.slow < 7 || this.ratio < 0.6) return
    this.slow = 0
    this.ratio *= 0.8
    this.resize(this.width, this.height)
  }

  /** Whether the pictures were made coarser, for a device that is slow to draw them. */
  get isCoarse() {
    return this.ratio < 1
  }
  /** That is only for as long as anything moves. */
  hold(isStill: boolean) {
    if (isStill === this.isStill) return
    this.isStill = isStill
    if (this.isCoarse) this.resize(this.width, this.height)
  }

  /** Where a point in the scene lands on screen, in CSS pixels. */
  project([x, y, z]: Point) {
    const near = this.eye / (this.eye - z)
    return [this.width / 2 + x * near, this.height / 2 - y * near]
  }
}
