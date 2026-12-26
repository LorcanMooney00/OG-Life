import type { Mesh, Point } from '../../geometry'
import { add, curve } from '../shapes'
import { GRAIN, STRIPE, VARNISH, WATER } from './hull'
import { KEEL } from './lines'

/** Where its outer edge is. */
type Edge = [x: number, y: number][]

/** The stem from the rail down, then on to the keel and along that to the rudder. */
const stem: Edge = [
  [79, 94],
  [69.6, 84],
  [62.6, 71],
  [58.6, STRIPE],
]
const stripe: Edge = [
  [58.6, STRIPE],
  [57.9, WATER],
]
const low: Edge = [
  [57.9, WATER],
  [54, 41],
  [46, 30.6],
  [33, 23.4],
  [12, 19],
  [-26, 16.2],
  [-71, 14],
]
const post: Edge = [
  [-71, 14],
  [-72.5, 36],
  [-74, 57],
]
const rudder: Edge = [
  [-79, 57],
  [-85, 46],
  [-86.6, 34],
  [-85, 22],
  [-79, 15.4],
  [-72, 14.2],
]

/** A thin board along such an edge, up to a line inside the hull, and the edge itself. */
function board(
  mesh: Mesh,
  edge: Edge,
  inner: (x: number, y: number) => [number, number],
  open: (y: number) => number,
) {
  const steps = edge.length > 2 ? 5 : 1
  const line = curve(
    edge.map(([x, y]): Point => [x, y, KEEL - 0.1]),
    steps,
  )
  const last = line.length - 1
  mesh.grid(1, last, (u, v) => {
    const [x, y, z] = line[Math.round(v * last)]
    const at = u ? inner(x, y) : [x, y]
    return [
      [at[0], at[1], z],
      [0, 0, 1],
      at[1] / GRAIN[0],
      at[0] / GRAIN[1],
      open(at[1]),
    ]
  })
  mesh.grid(1, last, (u, v) => {
    const i = Math.round(v * last)
    const [x, y, z] = line[i]
    const [x0, y0] = line[Math.max(0, i - 1)]
    const [x1, y1] = line[Math.min(last, i + 1)]
    const at: Point = [x, y, z * (1 - 2 * u)]
    return [at, [y0 - y1, x1 - x0, 0], y / GRAIN[0], x / GRAIN[1], open(y)]
  })
}

/** What of it is bare wood: the stem, as far down as the stripe. */
export const stemwood = (mesh: Mesh) =>
  board(
    mesh,
    stem,
    (x, y) => [x - 14, Math.max(STRIPE, y - 6)],
    () => VARNISH,
  )

/** And what is painted, like the hull. */
export function underwater(mesh: Mesh) {
  // Less and less light gets down there, as it is held close over the shelf.
  const open = (y: number) => 0.4 + 0.6 * Math.min(1, y / WATER)
  add(
    mesh,
    (m) =>
      board(
        m,
        stripe,
        (x, y) => [x - 16, y],
        () => 1,
      ),
    { tone: 'cream' },
  )
  add(
    mesh,
    (m) => {
      // Up to the middle of the hull, which hides that.
      board(m, low, (x, y) => [x * 0.8 - 6, Math.max(y, 46)], open)
      board(m, post, (x, y) => [x + 16, y], open)
      board(m, rudder, (_, y) => [post[0][0] - 0.8 - (y - 14) * 0.07, y], open)
    },
    { tone: 1 },
  )
}
