import type { Mesh } from '../geometry'
import { placesOf, type Pair, type Spot } from '../room/outline'
import type { Plan } from '../room/plan'
import { mould } from '../room/profile'
import { edgeOf, flat, GRAIN } from './frame'
import { LEDGE_CUT, WALNUT } from './shapes'
import { BRASS, thicker } from './sleeves'
import { wrap } from './wrap'

/** How far inside the edge of the frame the wood ends, and from where to where its ends
 * of brass go. */
const ENDS = 5
const CAP = [-0.6, 6]
/** How much thicker those are than the wood, with worn edges. */
const THICK = 0.8
const SWELL: Spot[] = [
  [0, -2],
  [0, 0.1],
  [0.7, THICK],
  [5.9, THICK],
  [6.6, 0.1],
  [6.6, -2],
]

/** The ledge from the wall on. */
const cutOf = ({ board, wall }: Plan): Spot[] => [
  [-26, wall - board.front],
  ...LEDGE_CUT,
]

/** The ledge under the frame. */
export function ledge(mesh: Mesh, plan: Plan) {
  const { board, wall } = plan
  const { left, right, foot } = edgeOf(board)
  const path: Pair[] = [
    [left + ENDS, foot],
    [right - ENDS, foot],
  ]
  // The frame stands right behind it.
  const behind: Pair[] = [
    [0, wall - board.front],
    ...flat(WALNUT),
    [24, 0],
    [900, 0],
  ]
  return mould(mesh, cutOf(plan), path, {
    ...{ z: board.front, soft: 99, grain: GRAIN, shift: [0.37, 0.41] },
    beside: [behind],
  })
}

/** What closes its ends. */
export function ledgeEnds(mesh: Mesh, plan: Plan) {
  const { left, right, foot } = edgeOf(plan.board)
  const cut = placesOf(cutOf(plan), 99)
  const swell = placesOf(SWELL, 0.5)
  for (const [x, way] of [
    [left, 1],
    [right, -1],
  ])
    wrap(
      mesh,
      cut,
      swell,
      (along, across) => ({
        at: [x + way * (CAP[0] + along), foot + across],
        along: [way, 0],
        across: [0, 1],
      }),
      { z: plan.board.front, grain: BRASS },
    )
  return thicker(cut, THICK)
}
