import type { Mesh } from '../geometry'
import type { Spot } from '../room/outline'
import { mould } from '../room/profile'
import {
  face,
  GRAIN,
  mark,
  mirrored,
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

/** Over the last upright, from the outer edge in: flat, with a long hollow in it. */
const post: Spot[] = [
  [0, -FRONT],
  [0, 0],
  [13, 0],
  [15, -3],
  [WIDE - 15, -3],
  [WIDE - 13, 0],
  [WIDE, 0],
  [WIDE, -10],
]

/** The last upright of each end, and the frame with its panels on the outside. */
export function sides(mesh: Mesh, { end, rear, brow, low, shelves }: Case) {
  const start = mark(mesh)
  const high = brow + INTO
  const shift: [number, number] = [0.23, 0.4]
  mould(
    mesh,
    post,
    [
      [end + OUT, low],
      [end + OUT, high],
    ],
    { z: FRONT, grain: GRAIN, shift, soft: 1.2 },
  )
  // The outside, as one sees it from there.
  const from = mark(mesh)
  const [left, right] = [-FRONT, -rear]
  const [l, r] = [left + STILE, right - STILE]
  face(mesh, [left, low, l, high], { z: 0, upright: true, shift })
  face(mesh, [r, low, right, high], {
    ...{ z: 0, upright: true, shift: [0.61, 0.1] },
  })
  // A rail behind each shelf, and a panel from each to the next.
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
  toEnd(mesh, from[0], [end + OUT, 0, 0])
  mirrored(mesh, start)
}
