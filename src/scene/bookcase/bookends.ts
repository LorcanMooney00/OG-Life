import { Mesh, unit } from '../geometry'
import type { Pair, Spot } from '../room/outline'
import { mould } from '../room/profile'
import { mark, mirrored, toEnd, type Case, type Rect } from './joinery'

/** Half as thick as a bookend is, how high, and from where to where it goes back. */
const HALF = 3.5
export const HIGH = 178
const [REAR, FRONT] = [-150, -8]
/** Its foot, away from the books. */
const FOOT = [62, 6]
/** After how much of it its brushed look begins anew. */
const BRUSHED = 760

/** A brass bookend on either side of the books, `at` so far from the middle, with a foot
 * where the screen has room for one. */
export function bookends(
  k: number,
  at: number,
  deck: number,
  hasFoot: boolean,
) {
  const brass = new Mesh()
  for (const side of [-1, 1]) {
    const x = side * at
    brass.box(
      [x - HALF * k, deck, REAR * k],
      [x + HALF * k, deck + HIGH * k, FRONT * k],
      2 * k,
      BRUSHED * k,
    )
    if (!hasFoot) continue
    const [wide, high] = FOOT.map((n) => n * k)
    const foot = [x, x + side * wide].sort((a, b) => a - b)
    brass.box(
      [foot[0], deck, REAR * k],
      [foot[1], deck + high, FRONT * k],
      2 * k,
      BRUSHED * k,
    )
  }
  return brass
}

/** From the edge of its outer face in: a thin round bead, and the field within that. */
const BEAD: Spot[] = [
  [0, 0],
  [2, 0],
  [2, 0, 1],
  [6, 0.2],
  [6, 0.2],
  [7, 0.2],
]
/** How far the field leans at its edges, as one that swells a little. */
const SWELLS = 0.3
/** Its brushed look, along and across. */
const FINE: Pair = [760, 210]

/** The outer face of both, which one sees from the side: flat brass would only show one
 * thing in all of it, and look like a board. */
export function plates(mesh: Mesh, { books, shelves: [deck] }: Case) {
  const all = mark(mesh)
  const [left, low, right, high]: Rect = [
    -FRONT + 1,
    deck + FOOT[1],
    -REAR - 1,
    deck + HIGH - 1,
  ]
  const corners: Pair[] = [
    [left, low],
    [right, low],
    [right, high],
    [left, high],
  ]
  mould(mesh, BEAD, corners, { closed: true, grain: FINE })
  const [inner, out] = BEAD.at(-1)!
  const [wide, tall] = [right - left - 2 * inner, high - low - 2 * inner]
  mesh.grid(6, 8, (u, v) => {
    const [x, y] = [left + inner + wide * u, low + inner + tall * v]
    const [a, b] = [u, v].map((n) => SWELLS * (2 * n - 1))
    return [[x, y, out], unit([a, b, 1]), x / FINE[0], y / FINE[1]]
  })
  toEnd(mesh, all[0], [books + HALF, 0, 0])
  mirrored(mesh, all)
}
