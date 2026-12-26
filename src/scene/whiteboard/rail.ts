import type { Mesh } from '../geometry'
import { placesOf, type Pair, type Spot } from '../room/outline'
import type { Block } from '../room/plan'
import { edgeOf, GRAIN } from './frame'
import { flat, fewer, RAIL, WALNUT } from './shapes'
import { BRASS } from './sleeves'
import { even, wrap } from './wrap'

/** How far inside the edge of the frame the wood ends, and how far beyond it the brass
 * does. */
const ENDS = 5
const BEYOND = 0.6
/** The brass around each end, from there on: a little thicker, with worn edges. */
const SWELL: Spot[] = [
  [0, -2],
  [0, 0.1],
  [0.7, 0.8],
  [5.9, 0.8],
  [6.6, 0.1],
  [6.6, -2],
]

/** The ledge under the frame, which is in `wood`, and its ends, which are in `metal`. */
export function ledge(wood: Mesh, metal: Mesh, board: Block) {
  const { left, right, foot } = edgeOf(board)
  const cut = placesOf(RAIL, 99, [flat(WALNUT)])
  wrap(
    wood,
    cut,
    even(left + ENDS, right - ENDS),
    (x, up) => ({ at: [x, foot + up], along: [1, 0], across: [0, 1] }),
    (_, far) => [4, far / GRAIN + 0.41],
  )
  const ends: Pair[] = [
    [left - BEYOND, 1],
    [right + BEYOND, -1],
  ]
  for (const [x, way] of ends)
    wrap(
      metal,
      fewer(cut),
      placesOf(SWELL, 0.5),
      (along, up) => ({
        at: [x + way * along, foot + up],
        along: [way, 0],
        across: [0, 1],
      }),
      (along, far) => [along / BRASS, far / BRASS],
    )
}
