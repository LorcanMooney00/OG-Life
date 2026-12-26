import type { Mesh } from '../geometry'
import { QUARTER, type Pair, type Spot } from '../room/outline'
import {
  face,
  FASCIA,
  mark,
  mirrored,
  panel,
  toEnd,
  wrap,
  type Case,
  type Rect,
} from './joinery'

/** The frieze stands on the last uprights, a little further out than those. */
export const OUT = 12
export const FRONT = 46
/** From below: the thin moulding, the frame, its panels, and the crown. */
const BEAD = 16
const RAIL = 9
const PANEL = 60
const CROWN = 86
/** How far the crown stands out from the frieze, and from the middle of the books. */
const REACH = 62
export const AHEAD = FRONT + REACH
/** Over the last uprights and the others it is plain, and so is the middle of it. */
const LAST = 50
const POST = 25
const MIDDLE = 62

/** From the top down: a lip, a wave, a band that keeps the light off the hollow under
 * it, and a small round. */
const profile: Spot[] = [
  [REACH - 10, CROWN],
  [REACH, CROWN],
  [REACH, 79.5],
  [59.5, 79.5, -QUARTER],
  [49, 67, QUARTER],
  [38.5, 54.5],
  [38.5, 52],
  [35, 52],
  [35, 35],
  [26, 35, -QUARTER],
  [10, 18],
  [10, 14.5],
  [7.5, 14.5, QUARTER],
  [0, 6],
  [0, -RAIL],
]
/** Where the frieze ends below: a round one, and a hollow back to the board there. */
const bead: Spot[] = [
  [0, BEAD + RAIL],
  [0, 15.5],
  [0, 15.5, 1],
  [0, 8.5],
  [-3, 8.5, -QUARTER],
  [FASCIA - FRONT, 0],
]

/** How far up and out all of it goes, from the case. */
export const crownOf = ({ brow }: Pick<Case, 'brow'>) => ({
  crown: brow + BEAD + 2 * RAIL + PANEL + CROWN,
  reach: OUT + REACH,
})

/** The frieze over the books, and the crown on top of it. */
export function crown(mesh: Mesh, { end, rear, brow, posts }: Case) {
  const low = brow + BEAD + RAIL
  const high = low + PANEL
  const around = { end: end + OUT, front: FRONT, rear }
  const under: Pair[] = [
    [0, -RAIL],
    [0, -RAIL - PANEL],
  ]
  wrap(mesh, profile, {
    ...{ ...around, at: high + RAIL },
    ...{ shift: [0.12, 0.35], beside: [under] },
  })
  const over: Pair[] = [
    [0, BEAD + 2 * RAIL + PANEL],
    [0, BEAD + RAIL],
  ]
  const board: Pair[] = [
    [FASCIA - FRONT, 0],
    [FASCIA - FRONT, -120],
  ]
  wrap(mesh, bead, {
    ...{ ...around, at: brow, shift: [0.55, 0.08] },
    beside: [over, board],
  })

  // From one upright to the next there is a panel, and in the middle a plain part.
  const right = end + OUT
  const stops = [
    ...[-right, LAST - right],
    ...posts.flatMap((at) => [at - POST, at + POST]),
    ...[right - LAST, right],
  ]
  stops.splice(stops.length / 2, 0, -MIDDLE, MIDDLE)
  framed(mesh, [low, high], stops, FRONT)
  // And one along each end.
  const from = mark(mesh)
  framed(mesh, [low, high], [-FRONT, -FRONT + 40, -rear - 40, -rear], 0)
  toEnd(mesh, from[0], [right, 0, 0])
  mirrored(mesh, from)
}

/** Plain wood from the first of the `stops` to the second, then a panel, and so on. */
function framed(mesh: Mesh, [low, high]: Pair, stops: number[], z: number) {
  for (let i = 1; i < stops.length; i++) {
    const part: Rect = [stops[i - 1], low, stops[i], high]
    const shift: Pair = [0.17 * i, 0.2 + 0.31 * i]
    if (i % 2) face(mesh, part, { z, upright: true, shift })
    else panel(mesh, part, { z, shift: [0.31, 0.62] })
  }
}
