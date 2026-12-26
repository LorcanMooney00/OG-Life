import type { Tone } from '../../bricks/palette'
import type { Mesh, Point } from '../../geometry'
import { add, tube } from '../shapes'

const tones: Tone[] = ['fir0', 'fir1', 'fir1', 'fir2', 'fir2', 'fir3']
/** From one needle to the next around a twig, so that no two are in line. */
const GOLDEN = 2.399963

/** The same every time, but as good as thrown. */
export function chance(a: number, b = 0) {
  const n = Math.sin(a * 127.1 + b * 311.7) * 43758.5453
  return n - Math.floor(n)
}

/** A twig of fir along a line, with `count` needles that are about `long`. */
export function twig(
  mesh: Mesh,
  line: Point[],
  { long, count, seed = 0 }: { long: number; count: number; seed?: number },
) {
  add(mesh, (m) => tube(m, line, long * 0.06, 4), { tone: 'bark1' })
  for (let i = 0; i < count; i++) {
    const t = ((i + 0.5) / count) * (line.length - 1)
    const n = Math.min(line.length - 2, Math.floor(t))
    const [a, b] = [line[n], line[n + 1]]
    const way = a.map((m, axis) => b[axis] - m)
    const length = Math.hypot(...way) || 1
    const [x, y, z] = way.map((m) => m / length)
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
    const root = a.map((m, axis) => m + way[axis] * (t - n)) as Point
    const tip = root.map(
      (m, axis) => m + (out[axis] * 0.85 + [x, y, z][axis] * lean) * size,
    ) as Point
    // As wide as it looks from the front, since it is far too thin to have sides.
    const across: Point = [tip[1] - root[1], root[0] - tip[0], 0]
    const wide = (long * 0.05) / (Math.hypot(...across) || 1)
    const face: Point = [out[0] * 0.6, out[1] * 0.6 + 0.3, 0.75]
    const size1 = Math.hypot(...face)
    const facing = face.map((m) => m / size1) as Point
    add(
      mesh,
      (m) => {
        for (const [spot, side, open] of [
          [root, -1, 0.45],
          [root, 1, 0.45],
          [tip, 0, 1],
        ] as const)
          m.vertex(
            spot.map((v, axis) => v + across[axis] * wide * side) as Point,
            facing,
            ...([0, 0, open] as const),
          )
      },
      { tone: tones[Math.floor(chance(i, seed + 3) * tones.length)] },
    )
  }
  return mesh
}
