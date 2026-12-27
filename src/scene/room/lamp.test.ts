import { describe, expect, test } from 'vitest'
import type { Point } from '../geometry'
import { lampIn } from './lamp'
import { lookIn } from './looks'
import { SOME_ROOM, type Plan } from './plan'
import { SOFTNESS } from './shade'

/** The room as it is on some screens: how large it all is, half of the bookcase, the
 * lower edge of that and of the board, how long and how high the board is, and how large
 * the bookcase is beside it. */
const ROOMS: Record<string, number[]> = {
  phone: [1.048, 254, -515, 1829, 740, 0.35],
  'phone with many goals': [1.06, 487, -983, 1633, 1181, 0.67],
  'phone with as many as there is room for': [1.06, 730, -1471, 1633, 1980, 1],
  'phone on its side': [0.4875, 316, -262, 2700, 740, 0.35],
  laptop: [1, 521, -503, 2112, 740, 0.35],
  'large screen': [1.125, 586, -562, 3400, 740, 0.35],
}
function planFor(
  [k, end, foot, long, high, size]: number[],
  isDark: boolean,
): Plan {
  const [own, rail, left] = [k * size, foot - 132, end + 240 * k]
  const wall = -300 * own
  return {
    ...{ ...SOME_ROOM, k, size, wall, floor: rail - 560 * k, rail, isDark },
    bookcase: {
      ...{ left: -end, right: end },
      ...{ top: 690 * own, foot, front: 40 * own },
    },
    board: {
      ...{ left, right: left + long },
      ...{ top: foot + high, foot, front: wall + 30 * k },
    },
  }
}

/** How strong it is on the wall there, as the shader has it. */
function pooled(plan: Plan, [x, y]: number[]) {
  const { at, way, far, reach } = lampIn(plan)
  const to = [x, y, plan.wall].map((n, i) => at[i] - n)
  const off = Math.hypot(...to)
  const edge = Math.cos(Math.atan(reach / far))
  const seen = to.reduce((sum, n, i) => sum + (n / off) * way[i], 0)
  const t = Math.min(1, Math.max(0, (seen - edge) / (1 - edge)))
  return ((far / off) ** 2 * t * t * (3 - 2 * t) * (to[2] / off)) / way[2]
}

/** How far to the right the bookcase throws its shadow on something at that depth. */
function shadowAt(plan: Plan, z: number) {
  const [x, , out] = lampIn(plan).at
  const { right, front } = plan.bookcase
  const middle = right + ((right - x) * (front - z)) / (out - front)
  return middle + SOFTNESS * (front - z)
}

describe.each(Object.entries(ROOMS))('the lamp on a %s', (_, room) => {
  const [day, evening] = [planFor(room, false), planFor(room, true)]

  test('stands in one place, high on the left, by day and in the evening', () => {
    expect(lampIn(day).at).toEqual(lampIn(evening).at)
    const [x, y, z] = lampIn(day).at
    expect(x).toBeLessThan(day.bookcase.right - 2000 * day.k)
    expect(y).toBeGreaterThan(day.bookcase.top)
    expect(z).toBeGreaterThan(day.bookcase.front)
  })

  test('leaves all that is written out of the shadow of the bookcase', () => {
    for (const plan of [day, evening])
      expect(shadowAt(plan, plan.board.front)).toBeLessThan(plan.board.left)
  })

  test('gives paper-white its own colour in the middle of the board by day', () => {
    const { board, floor, k } = day
    const [x, y] = [
      (board.left + board.right) / 2,
      (board.top + board.foot) / 2,
    ]
    const { lamp, sky, higher, floor: bounced } = lookIn(day)
    const high = (y - floor) / (1000 * k)
    const light = lamp.map(
      (n, i) =>
        n * pooled(day, [x, y]) +
        sky[i] * (1 + higher * high) +
        bounced[i] * (1 - high / Math.hypot(high, Math.sqrt(12.2))),
    )
    for (const n of light) {
      expect(n).toBeGreaterThan(0.85)
      expect(n).toBeLessThan(1.13)
    }
  })

  test('has all of the bookcase in its pool in the evening', () => {
    const { bookcase } = evening
    const y = (bookcase.top + bookcase.foot) / 2
    const strongest = pooled(evening, lampIn(evening).spot)
    for (const x of [bookcase.left, 0, bookcase.right])
      expect(pooled(evening, [x, y]) / strongest).toBeGreaterThan(0.55)
    // And it fades towards the end of the board, but is not gone at its beginning.
    const { board } = evening
    const along = [board.left, board.right].map((x) =>
      pooled(evening, [x, board.top] as unknown as Point),
    )
    expect(along[0]).toBeGreaterThan(0.35)
    expect(along[1]).toBeLessThan(along[0] / 2)
  })
})
