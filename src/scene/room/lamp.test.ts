import { describe, expect, test } from 'vitest'
import { mix } from '../easing'
import { folded, SIDES, type Side } from './fold'
import { lampIn } from './lamp'
import { lookIn } from './looks'
import { SOME_ROOM, type Plan } from './plan'
import { SOFTNESS } from './shade'

/** The room as it is on some screens: how large it all is, half of the bookcase, the
 * lower edge of that and of the board, how long and how high the board is, and how large
 * the bookcase is beside it. */
const ROOMS: Record<string, number[]> = {
  phone: [1.06, 357, -725, 1500, 900, 0.49],
  'phone with many goals': [1.06, 487, -983, 1633, 1181, 0.67],
  'phone on its side': [0.4875, 316, -262, 2050, 740, 0.35],
  laptop: [1.04, 765, -698, 2050, 860, 0.47],
  'large screen': [1.125, 586, -562, 2300, 740, 0.35],
}
function planFor(
  [k, end, foot, long, high, size]: number[],
  isDark: boolean,
): Plan {
  const [own, rail, corner] = [k * size, foot - 132, end + 330 * k]
  const [wall, floor, left] = [-300 * own, rail - 560 * k, corner + 330 * k]
  return {
    ...{ k, size, wall, corner, floor, rail, isDark, pens: {} },
    ceiling: floor + 2080 * k,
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

/** How strong it is on a wall there, as the shader has it. */
function pooled(plan: Plan, side: Side, [x, y]: number[]) {
  const { at, way, far, reach, beyond } = lampIn(plan, side)
  const to = [x, y, plan.wall].map((n, i) => at[i] - n)
  const off = Math.hypot(...to)
  const edge = Math.cos(Math.atan(reach / far))
  const seen = to.reduce((sum, n, i) => sum + (n / off) * way[i], 0)
  const t = Math.min(1, Math.max(0, (seen - edge) / (1 - edge)))
  const part = mix(beyond, 1, t * t * (3 - 2 * t))
  return ((far / off) ** 2 * part * (to[2] / off)) / way[2]
}

describe.each(Object.entries(ROOMS))('the lamp on a %s', (_, room) => {
  const [day, evening] = [planFor(room, false), planFor(room, true)]

  test('is the same one for both walls, high up and before all that hangs there', () => {
    for (const plan of [day, evening]) {
      const [here, there] = SIDES.map((side) =>
        folded(plan, side, lampIn(plan, side).at),
      )
      here.forEach((n, i) => expect(n).toBeCloseTo(there[i]))
      const { bookcase, board, corner, wall } = plan
      expect(here[1]).toBeGreaterThan(Math.max(bookcase.top, board.top))
      // So every shadow falls to the corner and down. Only in a low window a board goes on
      // past the lamp.
      expect(here[0]).toBeLessThan(bookcase.left)
      const { right } = board
      if (plan.k > 0.6) expect(corner + here[2] - wall).toBeGreaterThan(right)
    }
  })

  test('is as light on one side of the corner as on the other', () => {
    for (const plan of [day, evening])
      for (const y of [plan.floor, plan.rail, plan.ceiling]) {
        const [books, board] = SIDES.map((side) =>
          pooled(plan, side, [plan.corner, y]),
        )
        expect(books).toBeCloseTo(board)
        expect(books).toBeGreaterThan(0.3)
      }
  })

  test('throws the shadow of a small bookcase on its own wall alone', () => {
    const { bookcase, corner, size, wall } = day
    if (size > 0.5) return
    const [x, , out] = lampIn(day, 'books').at
    const { right, front } = bookcase
    const middle = right + ((right - x) * (front - wall)) / (out - front)
    expect(middle + SOFTNESS * (front - wall)).toBeLessThan(corner)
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
        n * pooled(day, 'board', [x, y]) +
        sky[i] * (1 + higher * high) +
        bounced[i] * (1 - high / Math.hypot(high, Math.sqrt(12.2))),
    )
    for (const n of light) {
      expect(n).toBeGreaterThan(0.85)
      expect(n).toBeLessThan(day.k > 0.6 ? 1.25 : 1.5)
    }
  })

  test('leaves nothing that hangs there in the dark in the evening', () => {
    const { bookcase, board, k } = evening
    const strongest = pooled(evening, 'board', lampIn(evening, 'board').spot)
    const ends = [
      ...[bookcase.left, 0, bookcase.right].map((x) => ['books', x] as const),
      ...[board.left, board.right].map((x) => ['board', x] as const),
    ]
    for (const [side, x] of ends) {
      const light = pooled(evening, side, [x, bookcase.top]) / strongest
      expect(light, `${side} at ${x}`).toBeGreaterThan(k > 0.6 ? 0.5 : 0.3)
    }
  })
})

test('the room to try all shaders in has a lamp as well', () => {
  expect(lampIn(SOME_ROOM, 'books').far).toBeGreaterThan(1000)
})
