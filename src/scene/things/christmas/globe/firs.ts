import { Mesh, STRIDE, type Point } from '../../../geometry'
import { chance } from '../fir'
import { columnOf } from './colours'
import { paint } from './forms'

export type Fir = {
  tall: number
  seed: number
  /** How far its lowest boughs reach, as a part of how tall it is. */
  wide: number
  /** How far up the lowest boughs are, if the roof hides those below. */
  from?: number
}
type Row = [side: number, out: number, up: number, colour: number, open: number]

const [deep, green, pale, white] = (
  ['fir0', 'fir1', 'fir2', 'snow'] as const
).map(columnOf)

/** The needles at the end of a bough, spread like fingers: its two roots and its
 * tip, one long and before it droops. */
const fingers: [Row, Row, Row][] = [-1, -0.5, 0, 0.5, 1].map((s) => {
  const out = 1 - 0.3 * s * s
  const tone = Math.abs(s) === 0.5 ? pale : green
  return [
    [s * 0.1 - 0.13, 0.12 + 0.2 * Math.abs(s), 0, deep, 0.35],
    [s * 0.1 + 0.13, 0.12 + 0.2 * Math.abs(s), 0, deep, 0.35],
    [s * 0.46, out, -0.03, tone, 1],
  ]
})
/** The snow on it, from its root to its tip, in the middle and at both sides. */
const heap: [out: number, half: number, up: number][] = [
  [0.3, 0.11, 0.05],
  [0.55, 0.21, 0.1],
  [0.78, 0.15, 0.09],
  [0.95, 0.03, 0.02],
]

/** A fir with snow on every bough. Those at its back are never seen. */
export function fir(
  mesh: Mesh,
  at: Point,
  { tall, seed, wide, from = 0 }: Fir,
) {
  paint(
    mesh,
    'log0',
    (m) =>
    m.lathe([[tall * 0.035, -4], [tall * 0.02, tall * 0.3]], ...at, 6), // prettier-ignore
  )
  const { data, corners } = mesh
  const tiers = Math.round(5 + tall / 8)
  for (let i = 0; i < tiers; i++) {
    const up = i / (tiers - 1)
    const high = 0.1 + 0.84 * up ** 0.92
    if (high < from) continue
    const long = tall * (0.03 + wide * (1 - up) ** 0.9)
    const count = Math.round(5 + 7 * (1 - up))
    const droop = 0.62 - 0.12 * up
    for (let j = 0; j < count; j++) {
      const n = seed * 100 + i * 17 + j
      const turn = ((j + (i % 2) / 2 + 0.6 * chance(n)) / count) * Math.PI * 2
      const [s, c] = [Math.sin(turn), Math.cos(turn)]
      if (c < -0.35) continue
      const size = long * (0.82 + 0.36 * chance(n, 1))
      const y0 = at[1] + tall * (high + 0.022 * chance(n, 2))
      const broad = 1.05 + 0.3 * up
      const put = (row: Row, facing: Point) => {
        const [side, out, lift, colour, open] = row
        const [a, b] = [side * broad * size, out * size]
        const drop = lift - droop * out * out + 0.12 * out - 0.3 * side * side
        data.push(
          at[0] + c * a + s * b,
          y0 + drop * size,
          at[2] - s * a + c * b,
        )
        const [x, y, z] = facing
        data.push(c * x + s * z, y, -s * x + c * z, colour, 0, open)
        return data.length / STRIDE - 1
      }
      const shade = 0.7 + 0.5 * chance(n, 3)
      for (const [a, b, tip] of fingers) {
        const facing: Point = [tip[0] * 0.8, 0.45, 0.78]
        for (const row of [a, b, tip]) {
          const one: Row = [row[0], row[1], row[2], row[3], row[4] * shade]
          corners.push(put(one, facing))
        }
      }
      heap.forEach(([out, half, lift], k) => {
        const spread = half * (0.75 + 0.5 * chance(n, 4 + k))
        const first = [-1, 0, 1].map((side) =>
          put(
            [
              side * spread,
              out,
              lift - Math.abs(side) * 0.05,
              white,
              k ? 1 : 0.7,
            ],
            [side * 0.7, 0.75, 0.2 + 0.25 * k],
          ),
        )[0]
        if (!k) return
        for (const m of [first, first + 1])
          corners.push(m - 3, m - 2, m + 1, m - 3, m + 1, m)
      })
    }
  }
  paint(
    mesh,
    'snow',
    (m) =>
    m.lathe([[tall * 0.022, tall * 0.9], [0, tall]], ...at, 5), // prettier-ignore
  )
}
