import type { Mesh } from '../geometry'
import { placesOf, type Pair, type Spot } from '../room/outline'
import type { Block } from '../room/plan'
import { mould } from '../room/profile'
import { edgeOf, GRAIN } from './frame'
import { fewer, flat, RAIL, rubbed, thicker, WALNUT } from './shapes'
import { even, wrap } from './wrap'

/** How far inside the edge of the frame the wood ends, and from where to where the brass
 * goes that closes it. */
const ENDS = 5
const FROM = -0.6
const TO = 6
/** How much larger the brass is than the wood, and how far its edges are rounded. */
const THICK = 0.5
const SOFT = 0.35

/** The ledge under the frame. */
export function ledge(mesh: Mesh, board: Block) {
  const { left, right, foot } = edgeOf(board)
  return wrap(
    mesh,
    rubbed(placesOf(RAIL, 99, [flat(WALNUT)])),
    even(left + ENDS, right - ENDS),
    (x, up) => ({ at: [x, foot + up], along: [1, 0], across: [0, 1] }),
    (_, far) => [4, far / GRAIN + 0.41],
  )
}

/** The brass at its ends: a plain piece in the same form, and flat on the outside. */
export function ledgeEnds(mesh: Mesh, board: Block) {
  const { left, right, foot } = edgeOf(board)
  const cut = fewer(thicker(rubbed(placesOf(RAIL, 99)), THICK))
  const swell: Spot[] = [
    [0, -SOFT],
    [SOFT, 0],
    [TO - FROM, 0],
    [TO - FROM, 0],
    [TO - FROM, -THICK],
  ]
  const face = cut.map(({ at, way }): Spot => [
    at[0] - SOFT * way[0],
    at[1] - 0.6 * SOFT * way[1],
  ])
  for (const [x, way] of [
    [left + FROM, 1],
    [right - FROM, -1],
  ]) {
    wrap(
      mesh,
      cut,
      placesOf(swell, 0.3),
      (along, up) => ({
        at: [x + way * along, foot + up],
        along: [way, 0],
        across: [0, 1],
      }),
      (along, far) => [along, far],
    )
    const ends: Pair[] = [
      [x, foot],
      [x + way * SOFT, foot],
    ]
    mould(mesh, face, way > 0 ? ends : ends.reverse(), { ends: true })
  }
  return mesh
}
