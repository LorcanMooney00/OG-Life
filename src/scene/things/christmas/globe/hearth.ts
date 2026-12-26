import type { Mesh, Point } from '../../../geometry'
import { chance } from '../fir'
import type { Paint } from './colours'
import { box, flat, paint } from './forms'
import { BACK, FLOOR, HEARTH } from './plan'
import { masonry } from './roof'

/** Half as wide as its opening is, how high that is, and where its front is. */
const [HALF, HIGH] = [8.4, 14.5]
const FACE = BACK + 7
const WIDE = 14
/** Where its shelf is. */
const MANTEL = FLOOR + 23.5
/** The middle of the fire. */
export const FIRE: Point = [HEARTH, FLOOR + 7, FACE - 1]

/** The opening is round at the top. */
const inside = (x: number, y: number, more = 0) =>
  Math.abs(x) < HALF + more && y < HIGH - 0.052 * x * x + more

/** A hearth of stone up to the ceiling, with a shelf over the fire. */
export function hearth(mesh: Mesh) {
  const left = HEARTH - WIDE
  masonry(mesh, [left, FLOOR, FACE], [[2 * WIDE, 0, 0], 22.5], {
    ...{ rows: 6, long: 5, seed: 2 },
    skip: (x, y) => inside(x - WIDE, y, 2.4),
  })
  masonry(
    mesh,
    [left + 3.5, MANTEL + 2, FACE - 2],
    [[2 * WIDE - 7, 0, 0], -MANTEL - 2],
    { rows: 2, long: 5, seed: 4 },
  )
  paint(mesh, 'stone2', (m) =>
    flat(
      m,
      [left, FLOOR, BACK],
      [
        [0, 0, 7],
        [0, 23, 0],
      ],
      [2, 4],
    ),
  )
  // The stones around the opening.
  const ring = 13
  for (let i = 0; i < ring; i++) {
    const at = (k: number, more: number): Point => {
      const t = (k / ring) * 2 - 1
      const side = Math.min(1, Math.abs(t) * 1.7)
      const x = Math.sign(t) * side * HALF
      const low =
        Math.abs(t) * 1.7 > 1 ? 1 - (Math.abs(t) - 1 / 1.7) / (1 - 1 / 1.7) : 1
      const y =
        (HIGH - 0.052 * HALF * HALF) * low +
        (low === 1 ? 0.052 * (HALF * HALF - x * x) : 0)
      const n = [x / HALF, low < 1 ? 0 : 1 - 0.7 * side]
      const long = Math.hypot(n[0], n[1])
      return [
        HEARTH + x + (n[0] / long) * more,
        FLOOR + y + (n[1] / long) * more,
        FACE + 1.2,
      ]
    }
    paint(mesh, i % 2 ? 'stone1' : 'stone0', (m) =>
      m.grid(1, 1, (u, v) => {
        const spot = at(i + 0.06 + 0.88 * u, v ? 3.2 : 0)
        const [x, y] = [spot[0] - HEARTH, spot[1] - FLOOR - 5]
        const far = Math.hypot(x, y)
        // Towards the fire on the inner side.
        const way = v ? 0.4 : -0.9
        return [spot, [(x / far) * way, (y / far) * way, 0.8], 0, 0]
      }),
    )
  }
  const wood = (from: Point, to: Point, tone: Paint = 'board0') =>
    paint(mesh, tone, (m) => box(m, from, to))
  wood(
    [left - 1.5, MANTEL, FACE - 5],
    [HEARTH + WIDE + 1.5, MANTEL + 2.4, FACE + 3.6],
  )
  wood(
    [left - 1, FLOOR, FACE],
    [HEARTH + WIDE + 1, FLOOR + 1.3, FACE + 5.5],
    'stone1',
  )
  // A few things on the shelf.
  const shelf = MANTEL + 2.4
  for (const [x, wide, high, tone] of [
    [-10, 2.2, 3.6, 'gold'],
    [-6, 1.6, 2.4, 'cream'],
    [6.5, 1.6, 3, 'red2'],
    [10, 2.6, 4.2, 'gold'],
  ] as const)
    wood(
      [HEARTH + x - wide / 2, shelf, FACE - 1],
      [HEARTH + x + wide / 2, shelf + high, FACE + 1.4],
      tone,
    )
}

/** The fire itself: what it lights behind it, its wood and its flames. */
export function fire(mesh: Mesh) {
  const [x, , z] = FIRE
  // The back of the hearth, brightest low down.
  paint(
    mesh,
    'ember',
    (m) =>
      m.grid(12, 5, (u, v) => {
        const across = u * 2 - 1
        const top = HIGH - 0.052 * (across * HALF) ** 2
        const glow = Math.exp(-2.2 * across * across - 3.2 * v * v)
        return [
          [x + across * HALF, FLOOR + 1 + top * v, FACE + 0.7],
          [0, 0, 1],
          0,
          0,
          0.05 + 1.5 * glow,
        ]
      }),
    { bright: 1 },
  )
  for (const [i, [a, b, y]] of (
    [
      [-5.5, 4.5, 2.4],
      [-4, 5.6, 3.8],
    ] as const
  ).entries())
    paint(
      mesh,
      'dark',
      (m) =>
        m.grid(5, 3, (u, v) => {
          const turn = (v - 0.2) * Math.PI
          const [up, near] = [Math.sin(turn), Math.cos(turn)]
          const spot: Point = [
            x + a + (b - a) * u,
            FLOOR + y + up * 1.2 + (i ? u : -u) * 1.1,
            z + 3 + near * 1.2,
          ]
          return [spot, [0, up, near], 0, 0, 1.5]
        }),
      { bright: 1 },
    )
  const tongues: [x: number, high: number, wide: number][] = [
    ...([
      [-5.2, 6, 2.6],
      [-2.6, 9.4, 3.2],
      [0.4, 12.4, 3.8],
      [3.2, 9, 3.2],
      [5.6, 5.6, 2.4],
    ] as const),
  ].map((one) => [...one])
  for (const [tone, size, bright, near] of [
    ['ember', 1, 3.4, 1.4],
    ['flame', 0.78, 5, 1.8],
    ['core', 0.5, 5.5, 2.2],
  ] as const)
    tongues.forEach(([at, high, wide], i) =>
      paint(
        mesh,
        tone,
        (m) =>
          m.grid(2, 6, (u, v) => {
            const half =
              wide *
              (0.5 + 0.5 * size) *
              0.72 *
              Math.sin(Math.PI * (0.22 + 0.78 * v)) ** 0.9 *
              (1 - 0.35 * v)
            const sway =
              1.5 * Math.sin(v * 3.4 + i * 2.1) * v + 0.5 * (chance(i) - 0.5)
            return [
              [
                x + at + sway + (u * 2 - 1) * half,
                FLOOR + 2.6 + high * size * v,
                z + near,
              ],
              [0, 0, 1],
              ...([0, 0, 1 - 0.35 * v] as const),
            ]
          }),
        { bright },
      ),
    )
}
