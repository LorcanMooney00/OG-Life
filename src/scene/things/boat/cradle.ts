import type { Mesh, Point } from '../../geometry'
import { curve } from '../shapes'
import { depthOf, hullAt } from './lines'
import { moulded } from './moulding'

/** How fine the grain is, along a board and across. */
const GRAIN = [420, 260]
/** Half as thick as the boards are that hold the hull, and how high they stand. */
const THICK = 4.4
const FOOT = 9
/** Across the edge of a board: how far to the side, how far out, and how it leans. */
const edge: [aside: number, out: number, lean: number][] = [
  [-1, 0, -1],
  [-0.8, 0.8, -0.6],
  [-0.4, 1.3, -0.2],
  [0.4, 1.3, 0.2],
  [0.8, 0.8, 0.6],
  [1, 0, 1],
]

/** One of the two boards that hold the hull, cut to fit it. */
function chock(mesh: Mesh, u: number, shift: number) {
  const top = depthOf(u, 46)
  const [x] = hullAt(u, 0.8)
  const [, , wide] = hullAt(u, top)
  /** Its outline on this side, from the horn that touches the hull to its foot. */
  const outer = curve(
    [
      [wide + 0.4, 46.6, 0],
      [wide + 2.6, 47, 0],
      [wide + 3.8, 44, 0],
      [wide + 2.4, 36, 0],
      [wide - 0.6, 27, 0],
      [wide - 1.2, 19, 0],
      [wide + 1.4, 12.4, 0],
      [wide + 3.6, FOOT, 0],
    ],
    3,
  )
  const last = outer.length - 1
  for (const way of [1, -1])
    for (const side of [1, -1])
      mesh.grid(1, last, (a, b) => {
        const [z, y] = outer[Math.round(b * last)]
        // Its other edge follows the hull down to the keel.
        const [, y1, z1] = hullAt(u, top + (1 - top) * Math.min(1, b * 1.6))
        const at: Point = a
          ? [0, Math.max(FOOT, b > 0.62 ? y : y1), side * z1]
          : [0, y, side * z]
        at[0] = x + way * THICK
        const [, up, far] = at
        return [at, [way, 0, 0], up / GRAIN[0] + shift, far / GRAIN[1] + shift]
      })
  mesh.grid(edge.length - 1, last, (a, b) => {
    const [aside, out, lean] = edge[Math.round(a * (edge.length - 1))]
    const i = Math.round(b * last)
    const [z, y] = outer[i]
    const [z0, y0] = outer[Math.max(0, i - 1)]
    const [z1, y1] = outer[Math.min(last, i + 1)]
    const long = Math.hypot(z1 - z0, y1 - y0)
    const [up, far] = [(z1 - z0) / long, (y0 - y1) / long]
    const at: Point = [x + aside * THICK, y + up * out, z + far * out]
    const flat = 1 - 0.6 * Math.abs(lean)
    return [
      at,
      [lean, up * flat, far * flat],
      y / GRAIN[0] + shift,
      (aside * THICK) / GRAIN[1] + shift,
    ]
  })
}

/** Its base, from the shelf up: how far out, and how high. */
const base: [out: number, y: number][] = [
  [-0.6, 0],
  [0.8, 0.6],
  [1.4, 1.8],
  [1.2, 3.2],
  [0, 4.2],
  [-2, 4.8],
  [-2.8, 5.6],
  [-2.8, 6.8],
  [-3.4, 8],
  [-4.8, 8.8],
  [-7, FOOT],
]

/** What the boat stands in. */
export function cradle(mesh: Mesh) {
  moulded(mesh, { from: [-64, -25], to: [58, 25], round: 5, outline: base })
  chock(mesh, 0.27, 0.52)
  chock(mesh, 0.74, 0.6)
}
