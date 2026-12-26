import { SIZE } from './bands'

/** Where in the picture to draw, and with what. */
export type Strip = {
  pen: CanvasRenderingContext2D
  top: number
  foot: number
  /** A number in between, another one each time. */
  some: (from: number, to: number) => number
}

/** Brown where the glaze is thin, and nearly black where it is thick. None goes over the
 * ends of the picture, which meet on every pot. */
export function clouds({ pen, top, foot, some }: Strip) {
  for (let i = 0; i < 46; i++) {
    const r = some(12, 44)
    const [x, y] = [some(1.5 * r, SIZE - 1.5 * r), some(top, foot)]
    const cloud = pen.createRadialGradient(0, 0, 0, 0, 0, r)
    const tone = i % 2 ? '116,96,52' : '6,34,42'
    cloud.addColorStop(0, `rgba(${tone},${some(0.12, 0.26)})`)
    cloud.addColorStop(1, `rgba(${tone},0)`)
    pen.setTransform(1.5, 0, 0, 0.8, x, y)
    pen.fillStyle = cloud
    pen.fillRect(-r, -r, 2 * r, 2 * r)
  }
  pen.resetTransform()
}

/** It breaks on the ridges that the fingers have left, more in one place than another. */
export function ridges({ pen, top, foot, some }: Strip) {
  for (let y = top + some(12, 22); y < foot; y += some(13, 27)) {
    const high = some(5, 11)
    const ridge = pen.createLinearGradient(0, 0, 0, high)
    ridge.addColorStop(0, 'rgba(136,100,54,0)')
    ridge.addColorStop(0.5, `rgba(136,100,54,${some(0.12, 0.34)})`)
    ridge.addColorStop(1, 'rgba(136,100,54,0)')
    pen.fillStyle = ridge
    for (let x = 0; x < SIZE; x += 8) {
      const a = (x / SIZE) * Math.PI * 2
      pen.setTransform(1, 0, 0, 1, x, y + 1.6 * Math.sin(a * 2 + y))
      pen.globalAlpha = 0.6 + 0.4 * Math.sin(a * 3 + y * 0.7)
      pen.fillRect(0, 0, 8, high)
    }
  }
  pen.resetTransform()
  pen.globalAlpha = 1
}

/** From where it ran: milky higher up, and dark further down. */
export function streaks({ pen, top, foot, some }: Strip) {
  const high = foot - top
  for (let i = 0; i < 110; i++) {
    const far = some(0.05, 0.75)
    const wide = some(3, 13)
    const x = some(0, SIZE - wide)
    const long = high * some(0.12, 0.45)
    const y = top + high * far
    const streak = pen.createLinearGradient(0, y, 0, y + long)
    const tone = far < 0.4 ? '146,186,160' : '8,38,42'
    streak.addColorStop(0, `rgba(${tone},0)`)
    streak.addColorStop(0.4, `rgba(${tone},${some(0.015, 0.06)})`)
    streak.addColorStop(1, `rgba(${tone},0)`)
    pen.fillStyle = streak
    // One over another, for soft sides.
    for (const n of [0, 0.14, 0.26, 0.38])
      pen.fillRect(x + n * wide, y, wide * (1 - 2 * n), long)
  }
}

/** Iron in the clay comes through. */
export function specks({ pen, top, foot, some }: Strip) {
  for (let i = 0; i < 130; i++) {
    pen.fillStyle = `rgba(38,22,12,${some(0.25, 0.7)})`
    pen.beginPath()
    pen.arc(some(0, SIZE), some(top, foot), some(0.4, 1.3), 0, Math.PI * 2)
    pen.fill()
  }
}
