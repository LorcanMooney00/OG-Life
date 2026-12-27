import { beforeEach, expect, it } from 'vitest'
import type { Mover } from './mover'
import { Pinch } from './pinch'
import type { Point } from './rest'

/** A board that is moved and made larger as the mover does it. */
class Hung {
  at: Point = [0, 0]
  zoom = 1
  scale = 1
  isHeld = true
  drag([x, y]: Point) {
    this.at = [this.at[0] + x, this.at[1] + y]
  }
  pinch(by: number, [x, y]: Point) {
    this.at = [by * (x + this.at[0]) - x, by * (y + this.at[1]) - y]
    this.zoom *= by
  }
  letGo() {
    this.isHeld = false
  }
  /** What of the board is at that spot of the screen. */
  under = ([x, y]: Point) => [
    (x + this.at[0]) / this.zoom,
    (y + this.at[1]) / this.zoom,
  ]
}
let hung: Hung
const begin = (...fingers: Point[]) =>
  new Pinch(hung as unknown as Mover, fingers)
/** From there to there, a hundredth of the way each time. */
const go = (hand: Pinch, [a, b]: Point[], [c, d]: Point[]) => {
  const part = (from: Point, to: Point, n: number): Point => [
    from[0] + ((to[0] - from[0]) * n) / 100,
    from[1] + ((to[1] - from[1]) * n) / 100,
  ]
  for (let n = 1; n <= 100; n++) hand.move([part(a, c, n), part(b, d, n)])
}

beforeEach(() => {
  hung = new Hung()
})

it('keeps under each finger what was there, wherever they go', () => {
  const [a, b, c, d]: Point[] = [
    [100, 600],
    [250, 360],
    [140, 420],
    [220, 292],
  ]
  const hand = begin(a, b)
  const was = [hung.under(a), hung.under(b)]
  go(hand, [a, b], [c, d])
  // It took a few pixels to be sure, and a few less are taken for trembling.
  const least = Math.hypot(80, 128) / Math.hypot(150, 240)
  expect(hung.zoom).toBeGreaterThan(least)
  expect(hung.zoom).toBeLessThan(least * 1.07)
  for (const [i, finger] of [c, d].entries())
    for (const [k, n] of hung.under(finger).entries())
      expect(Math.abs(n - was[i][k])).toBeLessThan(12)
})
it('only moves it for as long as they stay as far apart, or nearly', () => {
  const hand = begin([100, 300], [400, 300])
  // Eleven pixels are not yet four in a hundred of that.
  go(hand, [[100, 300], [400, 300]], [[160, 340], [471, 340]]) // prettier-ignore
  expect(hung.zoom).toBe(1)
  expect(hung.at[0]).toBeCloseTo(-65.5)
  expect(hung.at[1]).toBeCloseTo(-40)
  const near = begin([200, 300], [260, 300])
  // Those that are close together go eight pixels first.
  go(near, [[200, 300], [260, 300]], [[200, 300], [267, 300]]) // prettier-ignore
  expect(hung.zoom).toBe(1)
})
it('does not jump once it is sure', () => {
  const hand = begin([100, 300], [200, 300])
  hand.move([
    [100, 300],
    [230, 300],
  ])
  expect(hung.zoom).toBe(1)
  hand.move([
    [100, 300],
    [240, 300],
  ])
  expect(hung.zoom).toBeGreaterThan(1.05)
  expect(hung.zoom).toBeLessThan(1.08)
})
it('stays as large as it is under fingers that tremble', () => {
  const hand = begin([100, 300], [200, 300])
  go(hand, [[100, 300], [200, 300]], [[60, 300], [240, 300]]) // prettier-ignore
  const sizes = [1, -1, 0.4, 0.8, -0.7, -1, 0.9].map((by) => {
    hand.move([
      [60 - by, 300],
      [241 + by, 300],
    ])
    return hung.zoom
  })
  expect(new Set(sizes).size).toBe(1)
})
it('counts fingers that begin nearly together as a little apart', () => {
  const hand = begin([200, 300], [204, 300])
  go(hand, [[200, 300], [204, 300]], [[142, 300], [262, 300]]) // prettier-ignore
  expect(hung.zoom).toBeGreaterThan(2)
  expect(hung.zoom).toBeLessThan(3)
})
it('moves it by as much as they do on a board that one has stepped back from', () => {
  hung.scale = 0.8
  const hand = begin([100, 300], [200, 300])
  hand.move([
    [140, 300],
    [240, 300],
  ])
  expect(hung.at[0]).toBeCloseTo(-50)
})
