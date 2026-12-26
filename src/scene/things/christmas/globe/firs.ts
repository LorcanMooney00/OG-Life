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

const [deep, dark, green, snow] = (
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
  /** A spot this far out and up, `turn` of the way round, and which it is. */
  const put = (
    turn: number,
    out: number,
    up: number,
    rise: number,
    colour: number,
    open: number,
  ) => {
    const s = Math.sin(turn)
    const c = Math.cos(turn)
    const flat = Math.sqrt(1 - rise * rise)
    data.push(x0 + s * out, y0 + up, z0 + c * out)
    data.push(s * flat, rise, c * flat, colour, 0, open)
    return data.length / STRIDE - 1
  }
  const tiers = Math.round(5 + tall / 9)
  for (let i = 0; i < tiers; i++) {
    const up = i / (tiers - 1)
    const high = tall * (0.13 + 0.8 * up ** 0.94)
    if (high < from * tall) continue
    const long = tall * (0.035 + wide * (1 - up) ** 0.85)
    const teeth = Math.round(5 + 5 * (1 - up))
    // A little more than the half that faces the reader.
    const step = (Math.PI * 1.24) / teeth
    const start = -Math.PI * 0.62 + step * (chance(i, seed) - 0.5)
    const lift = long * 0.06 + 0.3
    /** The first corner of the spoke before. */
    let last = 0
    for (let j = 0; j <= teeth * 2; j++) {
      const n = seed * 100 + i * 23 + j
      const tip = j % 2
      const turn = start + (j / 2) * step + 0.12 * step * (chance(n) - 0.5)
      const size = long * (tip ? 0.86 + 0.34 * chance(n, 1) : 0.62)
      const drop = tip ? 0.5 + 0.16 * chance(n, 2) : 0.24
      // From the trunk to the edge, dark below the next tier.
      const a = put(turn, long * 0.1, high + long * 0.2, 0.5, deep, 0.3)
      const [half, end] = [size * 0.6, high - size * drop]
      const [mid, dim] = tip ? [dark, 0.8] : [deep, 0.3]
      put(turn, half, high - half * drop * 0.6, 0.5, mid, dim)
      put(turn, size, end, 0.3, tip ? green : deep, tip ? 1 : 0.35)
      if (j)
        for (const k of [0, 1]) {
          const [b, c] = [last + k, a + k]
          corners.push(b, b + 1, c + 1, b, c + 1, c)
        }
      last = a
      // Some of them have lost their snow.
      if (!tip || chance(n, 5) < 0.2) continue
      // The snow on it: from a point, over a ridge, to a point.
      const broad = step * (0.3 + 0.16 * chance(n, 3))
      const far = size * (0.8 + 0.14 * chance(n, 4))
      const over = (out: number, more: number) =>
        high + lift * more - (out * out * drop * 0.98) / size
      const wideAt = size * 0.6
      const first = put(turn, size * 0.32, over(size * 0.32, 1), 0.86, snow, 1)
      put(turn - broad, wideAt * 0.97, over(wideAt, 0.5), 0.62, snow, 1.1)
      put(turn, wideAt, over(wideAt, 1.6), 0.86, snow, 1.6)
      put(turn + broad, wideAt * 0.97, over(wideAt, 0.5), 0.62, snow, 1.1)
      put(turn, far, over(far, 0.7), 0.8, snow, 1.5)
      for (const k of [1, 2]) {
        corners.push(first, first + k, first + k + 1)
        corners.push(first + 4, first + k + 1, first + k)
      }
    }
  }
  const top: [number, number][] = [
    [tall * 0.014, tall * 0.94],
    [0, tall],
  ]
  paint(mesh, 'frost', (m) => m.lathe(top, ...at, 5))
}
