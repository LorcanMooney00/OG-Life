import type { Mesh, Point } from '../../geometry'
import { add, curve, tube } from '../shapes'
import { berry } from './berry'
import { chance, twig } from './fir'

type Sprig = {
  /** Where it was cut, and where its tip is. */
  from: Point
  to: Point
  /** Where the berries are, on short stems from halfway along it. */
  berries?: Point[]
  /** How long its needles are. */
  long?: number
  size?: number
  seed?: number
}

/** A sprig of fir with two side shoots, and berries if it has any. */
export function sprig(
  mesh: Mesh,
  { from, to, berries = [], long = 9, size = 4, seed = 0 }: Sprig,
) {
  const way = to.map((n, axis) => n - from[axis])
  const spot = (t: number, aside = 0): Point => [
    from[0] + way[0] * t - way[1] * aside,
    from[1] + way[1] * t + way[0] * aside,
    from[2] + way[2] * t + 2 * Math.sin(t * 3),
  ]
  const count = Math.hypot(...way) * 2.2
  twig(mesh, curve([spot(0), spot(0.35, 0.03), spot(0.7, 0.01), spot(1)]), {
    ...{ long, seed },
    count: Math.round(count),
  })
  for (const side of [-1, 1]) {
    const at = side > 0 ? 0.22 : 0.36
    const line = [
      spot(at),
      spot(at + 0.2, side * 0.12),
      spot(at + 0.44, side * 0.26),
    ]
    twig(mesh, curve(line, 4), {
      ...{ long: long * 0.85, seed: seed + side },
      count: Math.round(count * 0.42),
    })
  }
  const root = spot(0.3)
  berries.forEach((at, i) => {
    add(mesh, (m) => tube(m, [root, at], 0.5, 4), { tone: 'bark1' })
    berry(mesh, at, size * (0.9 + 0.2 * chance(i, seed + 7)))
  })
  return mesh
}
