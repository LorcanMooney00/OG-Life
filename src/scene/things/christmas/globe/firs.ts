import { STRIDE, type Mesh, type Point } from '../../../geometry'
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

const [deep, dark, green, white] = (
  ['fir0', 'fir1', 'fir2', 'snow'] as const
).map(columnOf)

/** A fir with snow on top of its boughs, and dark below them. Every tier is a
 * skirt with a ragged edge, so that it is closed. Its back is never seen. */
export function fir(
  mesh: Mesh,
  at: Point,
  { tall, seed, wide, from = 0 }: Fir,
) {
  const { data, corners } = mesh
  const [x0, y0, z0] = at
  const trunk: [number, number][] = [
    [tall * 0.035, -4],
    [tall * 0.03, tall * 0.2],
  ]
  if (!from) paint(mesh, 'log0', (m) => m.lathe(trunk, ...at, 6))
  /** A spot this far out and up, \`turn\` of the way round. */
  const put = (
    turn: number,
    out: number,
    up: number,
    rise: number,
    colour: number,
    open: number,
  ) => {
    const [s, c] = [Math.sin(turn), Math.cos(turn)]
    const flat = Math.sqrt(1 - rise * rise)
    data.push(x0 + s * out, y0 + up, z0 + c * out)
    data.push(s * flat, rise, c * flat, colour, 0, open)
    return data.length / STRIDE - 1
  }
  const tiers = Math.round(5 + tall / 7)
  for (let i = 0; i < tiers; i++) {
    const up = i / (tiers - 1)
    const high = tall * (0.13 + 0.8 * up ** 0.94)
    if (high < from * tall) continue
    const long = tall * (0.035 + wide * (1 - up) ** 0.85)
    const teeth = Math.round(5 + 6 * (1 - up))
    // A little more than the half that faces the reader.
    const step = (Math.PI * 1.24) / teeth
    const start = -Math.PI * 0.62 + step * (chance(i, seed) - 0.5)
    let last: number[] | null = null
    for (let j = 0; j <= teeth * 2; j++) {
      const n = seed * 100 + i * 23 + j
      const tip = j % 2
      const turn = start + (j / 2) * step + 0.12 * step * (chance(n) - 0.5)
      const size = long * (tip ? 0.86 + 0.34 * chance(n, 1) : 0.62)
      const drop = tip ? 0.5 + 0.16 * chance(n, 2) : 0.24
      const spokes = [
        put(turn, long * 0.1, high + long * 0.2, 0.5, deep, 0.3),
        put(
          turn,
          size * 0.6,
          high - size * drop * 0.36,
          0.5,
          tip ? dark : deep,
          tip ? 0.8 : 0.3,
        ),
        put(
          turn,
          size,
          high - size * drop,
          0.3,
          tip ? green : deep,
          tip ? 1 : 0.35,
        ),
      ]
      if (last)
        for (const k of [0, 1]) {
          const [a, b, c, d] = [last[k], last[k + 1], spokes[k + 1], spokes[k]]
          corners.push(a, b, c, a, c, d)
        }
      last = spokes
      if (!tip) continue
      // The snow on it, with a ridge in the middle.
      const broad = step * (0.17 + 0.12 * chance(n, 3))
      const [near, far] = [0.4, 0.76 + 0.14 * chance(n, 4)]
      const lift = long * 0.05 + 0.25
      const row = (t: number, half: number, more: number, open: number) => {
        const [out, y] = [
          size * t,
          high + lift * more - size * drop * t * t * 0.98,
        ]
        return [-1, 0, 1].map((side) =>
          put(
            turn + side * half,
            out * (side ? 0.97 : 1),
            y - (side ? lift * 0.9 : 0),
            side ? 0.62 : 0.86,
            white,
            side ? open * 0.72 : open,
          ),
        )
      }
      const rows = [
        row(near, broad * 0.8, 1.2, 0.7),
        row((near + far) / 2, broad, 1.5, 1),
        row(far, broad * 0.35, 0.9, 1),
      ]
      for (const r of [0, 1])
        for (const k of [0, 1]) {
          const [a, b] = [rows[r], rows[r + 1]]
          corners.push(a[k], a[k + 1], b[k + 1], a[k], b[k + 1], b[k])
        }
    }
  }
  const top: [number, number][] = [
    [tall * 0.014, tall * 0.94],
    [0, tall],
  ]
  paint(mesh, 'snow', (m) => m.lathe(top, ...at, 5))
}
