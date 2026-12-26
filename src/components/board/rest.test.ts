import { describe, expect, it } from 'vitest'
import {
  acrossOf,
  glideAt,
  restOf,
  timeOf,
  type Point,
  type Push,
} from './rest'

const [left, middle, right] = [26, 384, 742]
/** Three columns on a phone, of which the middle one is long and the others short. */
const wall = {
  across: [0, 768] as Point,
  down: 1400,
  stops: [left, middle, right],
  writing: [
    { left: 62, top: 90, right: 380, bottom: 590 },
    { left: 420, top: 90, right: 738, bottom: 2000 },
    { left: 778, top: 90, right: 1096, bottom: 490 },
  ],
  sight: { left: 0, top: 10, right: 390, bottom: 770 },
}
const rest = (push: Partial<Push> & { at: Point }) =>
  restOf({ from: push.at, speed: [0, 0], ...push }, wall)

describe('how far the board can be moved across', () => {
  /** Columns 320 wide and 40 apart, on a board with room for as many as `places`. */
  const across = (written: number[], places: number, wide: number) => {
    const columns = written.map((at) => {
      const left = 80 + at * 360
      return { left, right: left + 320, top: 0, bottom: 1 }
    })
    const all = 80 + places * 360 - 40 + 80
    const goals = (all - wide) / 2
    return acrossOf(columns, goals, { end: all - wide, around: 80, wide })
  }
  it('is all of the way if it is written on to both ends', () => {
    expect(across([0, 1, 2, 3, 4], 5, 400)).toEqual([0, 1520])
  })
  it('is not to where nothing is written', () => {
    // On a phone, to where the last column is in sight with as much room beside it.
    expect(across([0, 1, 2, 3], 5, 400)).toEqual([0, 1160])
    expect(across([1], 3, 400)).toEqual([360, 440])
  })
  it('is always to where Goals are in the middle of the screen', () => {
    // All that is on their right is in sight there, and there is more on their left.
    expect(across([0, 1, 2, 3], 5, 1400)).toEqual([0, 260])
    expect(across([1, 2, 3, 4], 5, 1400)).toEqual([260, 520])
  })
  it('is nowhere on a screen with room for all of it', () => {
    expect(across([1, 2], 3, 1200)).toEqual([0, 0])
  })
})

describe('where the board comes to rest', () => {
  it('is wherever it was put down', () => {
    expect(rest({ from: [middle, 0], at: [560, 130] })).toEqual([560, 130])
  })
  it('is straight if a column is nearly in front of the reader', () => {
    expect(rest({ from: [middle, 0], at: [430, 0] })).toEqual([middle, 0])
    expect(rest({ from: [middle, 0], at: [560, 0] })).toEqual([560, 0])
  })
  it('lets one read the headings of a column', () => {
    // Those on the right would only begin in sight, and those here are cut off.
    expect(rest({ from: [middle, 0], at: [500, 0] })).toEqual([middle, 0])
    expect(rest({ from: [middle, 0], at: [532, 0] })).toEqual([532, 0])
  })
  it('is straight from further off after a flick', () => {
    const at: Point = [500, 0]
    expect(rest({ from: [middle, 0], at, speed: [0.4, 0] })).toEqual([right, 0])
  })
  it('is further on for a flick, but not past the next column', () => {
    const flick = { from: [left, 0] as Point, at: [120, 0] as Point }
    expect(rest({ ...flick, speed: [3, 0] })).toEqual([middle, 0])
    expect(rest({ ...flick, speed: [0.3, 0] })).toEqual([231, 0])
    // Slantwise as well, and there it is straightened from as far off.
    const at: Point = [600, 20]
    const slant = rest({ from: [middle, 0], at, speed: [0.15, 0.15] })
    expect(slant).toEqual([right, 78])
  })
  it('goes no further sideways than the hand after a flick up or down', () => {
    for (const from of [middle, 520])
      for (const aside of [-90, -30, 0, 30, 90]) {
        const at: Point = [from + aside, 200]
        const speed: Point = [aside / 150, 1.5]
        const [x, y] = rest({ from: [from, 0], at, speed })
        expect(Math.abs(x - at[0])).toBeLessThanOrEqual(Math.abs(aside) + 1)
        expect(y).toBe(Math.round(200 + 1.5 * (370 + 1.5 * 130)))
      }
  })
  it('is on the wall, however hard it was pushed', () => {
    const [from, at]: Point[] = [
      [middle, 900],
      [middle, 1200],
    ]
    expect(rest({ from, at, speed: [0, 9] })).toEqual([middle, 1400])
    expect(rest({ at: [-30, -20] })).toEqual([left, 0])
  })
  it('is never where nothing is written', () => {
    const across = { from: [middle, 1200] as Point, at: [560, 1200] as Point }
    const [x, y] = rest({ ...across, speed: [2, 0] })
    expect(x).toBe(right)
    // As far up as there is all of it, or most of a screen.
    expect(y).toBe(490 - 400 - 10)
    // The same without a flick, and when a column got shorter.
    expect(rest({ at: [right, 400] })).toEqual([right, 80])
  })
  it('is left to the reader who moves it with the keys', () => {
    expect(rest({ at: [424, 40], nearly: 0 })).toEqual([424, 40])
  })
})

it('goes most of the way through a long list for a hard flick', () => {
  const [, y] = rest({ from: [middle, 0], at: [middle, 150], speed: [0, 2.2] })
  expect(y).toBeGreaterThan(1200)
})

it('glides on as fast as the hand was, only gets slower, and never flies past', () => {
  for (const [to, speed] of [
    [600, 2],
    [150, 2],
    [900, 0.8],
  ]) {
    const time = timeOf(to, speed)
    const at = glideAt(0, to, speed, time)
    if (time > 180 && time < 2400) expect(at(1) / speed).toBeCloseTo(1, 1)
    const all = Array.from({ length: 101 }, (_, i) => at((time * i) / 100))
    expect(all.at(-1)).toBe(to)
    if (time < 2400)
      for (const [i, n] of all.slice(1).entries())
        expect(n).toBeGreaterThanOrEqual(all[i])
  }
})
