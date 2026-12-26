import type { Mesh } from '../geometry'
import { openness, QUARTER, type Pair, type Spot } from '../room/outline'
import { drawersOf } from './drawers'
import {
  dim,
  face,
  FASCIA,
  mark,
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
/** The plain part at either edge of the end of the frieze. */
const STILE = 40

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
/** From the lower edge of the frieze to the foot of the crown. */
const HIGH = BEAD + 2 * RAIL + PANEL

// What takes light from each of them, as one sees it from its end.
const underCrown: Pair[][] = [
  [
    [0, -RAIL],
    [0, -HIGH],
  ],
]
const aroundBead: Pair[][] = [
  [
    [0, HIGH],
    [0, BEAD + RAIL],
  ],
  [
    [FASCIA - FRONT, 0],
    [FASCIA - FRONT, -120],
  ],
  profile.map(([out, high]) => [out, high + HIGH]),
]
const roof: Pair[][] = [profile.map(([out, high]) => [out, high])]
/** What is left of the light so far below the crown. */
const under = (far: number) => openness({ at: [0, -far], way: [1, 0] }, roof)

/** How far up and out all of it goes, from the case. */
export const crownOf = ({ brow }: Pick<Case, 'brow'>) => ({
  crown: brow + HIGH + CROWN,
  reach: OUT + REACH,
})

export function crown(mesh: Mesh, { end, rear, brow }: Case) {
  wrap(mesh, profile, {
    ...{ end: end + OUT, front: FRONT, rear, at: brow + HIGH },
    ...{ shift: [0.12, 0.35], beside: underCrown },
  })
}
/** The lower edge of the frieze. */
export function edge(mesh: Mesh, { end, rear, brow }: Case) {
  wrap(mesh, bead, {
    ...{ end: end + OUT, front: FRONT, rear, at: brow },
    ...{ shift: [0.55, 0.08], beside: aroundBead },
  })
}

/** The frieze under it, with a panel over every drawer, so that what is upright goes on
 * from the brackets up to the crown. */
export function frieze(mesh: Mesh, body: Case) {
  const right = body.end + OUT
  const panels = drawersOf(body).flatMap(([left, , to]) => [left, to])
  framed(mesh, body, [-right, ...panels, right], FRONT)
}
/** The same at its right end. The other end is never in sight. */
export function friezeEnd(mesh: Mesh, body: Case) {
  const [from] = mark(mesh)
  const [near, far] = [-FRONT, -body.rear]
  framed(mesh, body, [near, near + STILE, far - STILE, far], 0)
  toEnd(mesh, from, [body.end + OUT, 0, 0])
}

/** Plain wood from the first of the `stops` to the second, then a panel, and so on. */
function framed(mesh: Mesh, { brow }: Case, stops: number[], z: number) {
  const start = mesh.data.length
  const low = brow + BEAD + RAIL
  const high = low + PANEL
  for (let i = 1; i < stops.length; i++) {
    const part: Rect = [stops[i - 1], low, stops[i], high]
    const shift: Pair = [0.17 * i, 0.2 + 0.31 * i]
    if (i % 2) face(mesh, part, { z, upright: true, shift })
    else panel(mesh, part, { z, shift: [0.31, 0.62] })
  }
  const lights = new Map<number, number>()
  dim(mesh, start, (_, y) => {
    const far = Math.round(high + RAIL - y)
    const light = lights.get(far) ?? under(far)
    lights.set(far, light)
    return light
  })
}
