import { Mesh, type Point } from '../../geometry'
import { GLASS, GLOW } from '../../kinds'
import type { Part } from '../shapes'
import { FLOOR } from './glass'

/** The lamp hangs well in front of the row, on the left and a little higher than the jar. So
 * its light goes back, and about half as far to the right. This is that way as seen from
 * above, one long. */
const AWAY = [0.45, -0.89]
const LAMP = '#ffc27c'
/** Right before the bookend, which stops what comes through. */
const BOOKEND = 39
/** Just over the wood, so that neither hides the other. */
const [UNDER, OVER] = [0.4, 0.7]

/** From 0 to 1 between these two, without a corner at either. */
function rise(from: number, to: number, at: number) {
  const t = Math.min(1, Math.max(0, (at - from) / (to - from)))
  return t * t * (3 - 2 * t)
}
/** A soft line: 1 in its middle, and next to nothing twice as far off as it is `wide`. */
const line = (off: number, wide: number) => Math.exp(-((off / wide) ** 2))

/** Lays light over a surface, from 0 to 1 at each spot. */
function lay(
  mesh: Mesh,
  [columns, rows]: [number, number],
  at: (u: number, v: number) => [spot: Point, bright: number],
) {
  mesh.grid(columns, rows, (u, v) => {
    const [spot, bright] = at(u, v)
    // It fades by the third power from the middle of a glow, see `litUp`.
    const far = 1 - Math.max(0, bright) ** (1 / 3)
    return [spot, [0, 0, 0], far, 0]
  })
}

/** What falls through the jar. Its round side and its thick floor bend the light together
 * behind it, into two bright lines that meet in one, with a soft pool around them. */
export function shine(): Part {
  const mesh = new Mesh()
  // On the shelf, from under the jar on until the bookend is in the way.
  lay(mesh, [20, 10], (u, v) => {
    const [side, on] = [2 * u - 1, 14 + 72 * v]
    const off = side * (32 - 14 * v)
    const x = on * AWAY[0] - off * AWAY[1]
    const z = on * AWAY[1] + off * AWAY[0]
    const lines = line(Math.abs(side) - 0.62 * (1 - rise(0, 0.6, v)), 0.2)
    const ends = rise(0, 0.12, v) * (1 - rise(0.45, 1, v))
    const edge = (1 - side * side) * (1 - rise(32, BOOKEND, x))
    return [[Math.min(x, BOOKEND), OVER, z], (0.5 + 0.5 * lines) * ends * edge]
  })
  // On the bookend, where the side of the jar draws it out into a curved line that comes
  // forward at its foot.
  lay(mesh, [14, 12], (u, v) => {
    const [back, high] = [-24 + 100 * u, 1 + 106 * v]
    const off = back - 32 + 34 * (1 - v) ** 5 - 12 * v * v
    const lines = 0.8 * line(off, 6 + 9 * v) + 0.5 * line(off - 6, 28)
    const ends = (0.45 + 0.55 * rise(0, 0.12, v)) * (1 - rise(0.4, 1, v))
    const edge = rise(0, 0.2, u) * (1 - rise(0.7, 1, u))
    return [[BOOKEND, high, -back], 0.95 * lines * ends * edge]
  })
  // And a thin line of it before the jar, on the right, past the shade at its foot.
  lay(mesh, [24, 8], (u, v) => {
    const a = 0.42 + (2 * u - 1) * 1.05
    const r = 32 + 34 * v
    const lines = 0.7 * line(r - 42, 4) + 0.3 * line(r - 43, 13)
    const ends = (1 - (2 * u - 1) ** 2) ** 2 * (1 - rise(0.6, 1, v))
    const x = r * Math.sin(a)
    return [
      [Math.min(x, BOOKEND), OVER, r * Math.cos(a)],
      lines * ends * (1 - rise(30, BOOKEND, x)),
    ]
  })
  return { mesh, kind: GLOW, colour: LAMP, grainScale: 0, stays: true }
}

/** What gathers in its floor, along the side that is away from the lamp. */
export function gathered(): Part {
  const mesh = new Mesh()
  lay(mesh, [20, 4], (u, v) => {
    const a = Math.atan2(AWAY[0], AWAY[1]) + (2 * u - 1) * 1.9
    const r = 14 + 15 * v
    const bright = 0.7 * (1 - (2 * u - 1) ** 2) * rise(0, 0.7, v)
    return [
      [r * Math.sin(a), FLOOR + 0.4, r * Math.cos(a)],
      bright * (1 - rise(0.8, 1, v)),
    ]
  })
  return { mesh, kind: GLOW, colour: LAMP, grainScale: 0 }
}

/** From the middle of the jar out: how dark the wood is under it. It is most so in the thin
 * line that the jar stands on. */
const DARK = [
  [0, 0],
  [22, 0.06],
  [28, 0.45],
  [31, 0.74],
  [33.5, 0.62],
  [36, 0.34],
  [40, 0.12],
  [45, 0],
]

/** The shade right where it stands, finer than the corners of a board could show it. It is
 * a film as dark as the night in a glass ball, see `clear`, that faces the reader so that
 * nothing shines in it. */
export function shade(): Part {
  const mesh = new Mesh()
  mesh.grid(40, DARK.length - 1, (u, v) => {
    const [r, dark] = DARK[Math.round(v * (DARK.length - 1))]
    const a = -2 * Math.PI * u
    const x = Math.min(r * Math.sin(a), BOOKEND)
    return [[x, UNDER, r * Math.cos(a)], [0, 0.3, 0.954], 0, 0, 1 - dark]
  })
  return { mesh, kind: GLASS, grainScale: 0, stays: true }
}
