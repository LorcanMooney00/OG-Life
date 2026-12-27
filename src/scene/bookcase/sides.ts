import type { Mesh } from '../geometry'
import type { Spot } from '../room/outline'
import { mould } from '../room/profile'
import {
  dim,
  face,
  GRAIN,
  mark,
  mirrored,
  openBy,
  panel,
  POST,
  toEnd,
  type Case,
} from './joinery'

/** How far the frame on either end stands out from the case, and before the shelves. */
export const OUT = 10
export const FRONT = 44
const WIDE = POST + OUT
/** It goes on up to the underside of the frieze. */
const INTO = 9
/** How wide the parts of that frame are. */
const STILE = 52
const RAIL = 46
/** So far from the wall that takes no light from it any more. */
const WALL = 90

/** Over the last upright, from the outer edge in: flat, with a long hollow in it. Its side is
 * the first stile of the frame on the end, as all of it is one piece of wood. */
const post: Spot[] = [
  [0, -STILE],
  [0, 0],
  [13, 0],
  [15, -3],
  [WIDE - 15, -3],
  [WIDE - 13, 0],
  [WIDE, 0],
  [WIDE, -10],
]
/** The middle of it, which is where the upright under the frieze is, and a bracket. */
export const middleOf = ({ end }: Pick<Case, 'end'>) => end + OUT - WIDE / 2

/** The last uprights, one like the other. */
export function posts(mesh: Mesh, { end, brow, low }: Case) {
  const start = mark(mesh)
  mould(
    mesh,
    post,
    [
      [end + OUT, low],
      [end + OUT, brow + INTO],
    ],
    { z: FRONT, grain: GRAIN, shift: [0.23, 0.4], soft: 1.2 },
  )
  mirrored(mesh, start)
}

/** The outside of either end: a frame, with a panel from each shelf to the next. */
export function outside(mesh: Mesh, { end, rear, brow, low, shelves }: Case) {
  const all = mark(mesh)
  const [start] = all
  const high = brow + INTO
  const right = -rear
  const [l, r] = [STILE - FRONT, right - STILE]
  // The one at the wall. The other is the side of the post.
  face(mesh, [r, low, right, high], {
    ...{ z: 0, upright: true, shift: [0.61, 0.1] },
  })
  const rails = [
    [brow - 60, high],
    ...shelves.map((y) => [y - 18 - RAIL / 2, y - 18 + RAIL / 2]),
    [low, low + 36],
  ]
  rails.forEach(([a, b], i) => {
    face(mesh, [l, a, r, b], { z: 0, shift: [0.4 + 0.2 * i, 0.3] })
    const next = rails[i + 1]
    if (next)
      panel(mesh, [l, next[1], r, a], {
        ...{ z: 0, upright: true, shift: [0.3 * i, 0.5 + 0.27 * i] },
      })
  })
  dim(mesh, start, (x) => openBy(right - x, WALL))
  toEnd(mesh, start, [end + OUT, 0, 0])
  mirrored(mesh, all)
}
