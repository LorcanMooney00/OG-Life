import { rectangle, type Mesh } from '../geometry'
import { placesOf, type Pair } from '../room/outline'
import type { Block } from '../room/plan'
import { mould } from '../room/profile'
import { DEEP, flat, OUT, rubbed, STRIP, WALNUT } from './shapes'
import { even, wrap } from './wrap'

/** After how much of it the grain begins anew. */
export const GRAIN = 420
/** Where in the print each side is cut from: the lower one, the right, the upper and the
 * left. They are all equally dark there. */
const CUTS = [0, 0.21, 0.14, 0.7]
/** Far enough for its light not to matter. */
const FAR = 900
/** How far from the corners the wood begins, which nobody sees in the sleeves. */
const COVERED = 44

/** The outer edge of the frame, all around. */
export const edgeOf = ({ left, right, top, foot }: Block) => ({
  ...{ left: left - OUT, right: right + OUT },
  ...{ top: top + OUT, foot: foot - OUT },
})

/** The places of the walnut, with the shade from what is beside it. */
export const walnutPlaces = () =>
  rubbed(
    placesOf(WALNUT, 99, [
      flat(STRIP),
      [
        [24, 0],
        [FAR, 0],
      ],
      [
        [-FAR, -DEEP],
        [0, -DEEP],
      ],
    ]),
  )

/** The four sides of walnut. Each is out of a piece of its own, and which one that is
 * stands where others have how far along it a spot is: even ones lie, odd ones stand. */
export function frame(
  mesh: Mesh,
  board: Block,
  cut: ReturnType<typeof walnutPlaces>,
) {
  const { left, foot, right, top } = edgeOf(board)
  const sides = [
    [left, foot, 1, 0],
    [right, foot, 0, 1],
    [right, top, -1, 0],
    [left, top, 0, -1],
  ]
  sides.forEach(([x, y, a, b], piece) => {
    const long = piece % 2 ? top - foot : right - left
    wrap(
      mesh,
      cut,
      even(COVERED, long - COVERED),
      (along, across) => ({
        at: [x + a * along - b * across, y + b * along + a * across],
        along: [a, b],
        across: [-b, a],
      }),
      (_, far) => [piece, far / GRAIN + CUTS[piece]],
    )
  })
  return mesh
}

/** The strip of brass along the inside of it. */
export function strip(mesh: Mesh, board: Block) {
  const { left, foot, right, top } = edgeOf(board)
  const path: Pair[] = rectangle(left, foot, right, top, 0)
  return mould(mesh, STRIP, path, {
    ...{ closed: true, soft: 99, grain: [60, 60] },
    beside: [flat(WALNUT)],
  })
}
