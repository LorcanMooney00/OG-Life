import { describe, expect, it } from 'vitest'
import { glideAt, restOf, timeOf, type Range } from './rest'

describe('where the board comes to rest', () => {
  /** The board goes from 100 to 1600, with some of the wall on either side, and is empty
   * on the right. */
  const range: Range = {
    ...{ written: [100, 1200], board: [100, 1600], wall: [0, 1700] },
  }
  const rest = (at: number, speed = 0) => restOf(at, speed, range)
  it('is wherever it was put down', () => {
    for (const at of [0, 60, 130, 433, 777, 1590, 1650, 1700])
      expect(rest(at)).toBe(at)
  })
  it('is further on the faster the hand was, and much further for a hard flick', () => {
    const far = [0.3, 1, 1.5, 2, 3].map((speed) => rest(400, speed) - 400)
    expect(far).toEqual([14, 110, 223, 367, 744])
    expect(rest(800, -1)).toBe(690)
  })
  it('is never in front of an empty board, however hard it was pushed', () => {
    expect(rest(600, 9)).toBe(1200)
    expect(rest(600, -9)).toBe(100)
  })
  it('is at the end of the board for the next push from there', () => {
    expect(rest(1200, 9)).toBe(1600)
    expect(rest(1200, 1)).toBe(1310)
    // Any nearer to the end of the writing, one is there.
    expect(rest(1180, 9)).toBe(1600)
    expect(rest(1600, -9)).toBe(100)
  })
  it('is on the wall for one more', () => {
    expect(rest(1600, 0.5)).toBe(1633)
    expect(rest(1590, 9)).toBe(1700)
    expect(rest(100, -9)).toBe(0)
    // And back again from there it is as from anywhere.
    expect(rest(1700, -9)).toBe(100)
  })
  it('is never past the end of the wall', () => {
    expect(rest(1760)).toBe(1700)
    expect(rest(-60, -1)).toBe(0)
  })
  it('is anywhere on the wall if all of the board is in sight', () => {
    const range: Range = {
      ...{ written: [160, 160], board: [160, 160], wall: [0, 320] },
    }
    expect(restOf(160, 1, range)).toBe(270)
    expect(restOf(90, 0, range)).toBe(90)
    expect(restOf(160, -9, range)).toBe(0)
  })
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
