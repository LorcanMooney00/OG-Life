import { spotOf, type Tone } from '../../bricks/palette'
import type { Mesh, Point } from '../../geometry'
import { add, tube } from '../shapes'

/** Where these are in the palette. A twig has too many needles to look each up. */
export const spots = (tones: Tone[]) => tones.map((t) => spotOf(t, 'emerald'))
const tones = spots(['fir0', 'fir1', 'fir1', 'fir2', 'fir2', 'fir3'])
/** From one needle to the next around a twig, so that no two are in line. */
const GOLDEN = 2.399963

/** The same every time, but as good as thrown. */
export function chance(a: number, b = 0) {
  const n = Math.sin(a * 127.1 + b * 311.7) * 43758.5453
  return n - Math.floor(n)
}

type Needle = {
  root: Point
  tip: Point
  facing: Point
  /** Half its width. */
  wide: number
  /** How far along it is widest: at its root (0), which is straight then, or further on,
   * with a point at both ends. */
  bulge?: number
  /** Where its colour is, from `spots`. */
  tone: number
  /** How much light gets to its root and to its tip. */
  open: [root: number, tip: number]
}

/** One needle, as wide as it looks from the front, since it is far too thin to
 * have sides. */
export function needle(mesh: Mesh, one: Needle) {
  const { root, tip, facing, wide, tone, open, bulge = 0 } = one
  const [x, y, z] = root
  const [across, up] = [tip[1] - y, x - tip[0]]
  const by = wide / (Math.hypot(across, up) || 1)
  const [dx, dy] = [across * by, up * by]
  const long = Math.hypot(facing[0], facing[1], facing[2])
  const [p, q, r] = [facing[0] / long, facing[1] / long, facing[2] / long]
  const first = mesh.put(x - dx, y - dy, z, p, q, r, tone, 0.5, open[0])
  mesh.put(
    x + dx + bulge * (tip[0] - x),
    y + dy + bulge * (tip[1] - y),
    z + bulge * (tip[2] - z),
    p,
    q,
    r,
    tone,
    0.5,
    open[0] + bulge * (open[1] - open[0]),
  )
  mesh.put(tip[0], tip[1], tip[2], p, q, r, tone, 0.5, open[1])
  mesh.triangle(first, first + 1, first + 2)
}

/** Where the needles of a twig are, from its root to its tip. There are
 * thousands, so this is written out in full rather than short. */
export function around(
  line: Point[],
  { long, count, seed = 0 }: { long: number; count: number; seed?: number },
  each: (root: Point, tip: Point, out: Point, luck: number) => void,
) {
  for (let i = 0; i < count; i++) {
    const t = ((i + 0.5) / count) * (line.length - 1)
    const n = Math.min(line.length - 2, Math.floor(t))
    const [a, b] = [line[n], line[n + 1]]
    const [dx, dy, dz] = [b[0] - a[0], b[1] - a[1], b[2] - a[2]]
    const length = Math.hypot(dx, dy, dz) || 1
    const [x, y, z] = [dx / length, dy / length, dz / length]
    const flat = Math.hypot(x, y) || 1
    const turn = i * GOLDEN + chance(i, seed)
    const [c, s] = [Math.cos(turn), Math.sin(turn)]
    // Away from the twig, and as much along it.
    const out: Point = [
      (y / flat) * c + ((x * z) / flat) * s,
      (-x / flat) * c + ((y * z) / flat) * s,
      -flat * s,
    ]
    const lean = 0.55 + 0.4 * chance(i, seed + 1)
    const size = long * (0.75 + 0.5 * chance(i, seed + 2))
    const on = t - n
    const root: Point = [a[0] + dx * on, a[1] + dy * on, a[2] + dz * on]
    const tip: Point = [
      root[0] + (out[0] * 0.85 + x * lean) * size,
      root[1] + (out[1] * 0.85 + y * lean) * size,
      root[2] + (out[2] * 0.85 + z * lean) * size,
    ]
    each(root, tip, out, chance(i, seed + 3))
  }
}

/** A twig of fir along a line, with `count` needles that are about `long`. */
export function twig(
  mesh: Mesh,
  line: Point[],
  needles: { long: number; count: number; seed?: number },
) {
  const { long } = needles
  add(mesh, (m) => tube(m, line, long * 0.06, 4), { tone: 'bark1' })
  around(line, needles, (root, tip, out, luck) =>
    needle(mesh, {
      ...{ root, tip, wide: long * 0.05, open: [0.45, 1] },
      facing: [out[0] * 0.6, out[1] * 0.6 + 0.3, 0.75],
      tone: tones[Math.floor(luck * tones.length)],
    }),
  )
  return mesh
}
