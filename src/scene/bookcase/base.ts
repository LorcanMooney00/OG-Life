import type { Mesh } from '../geometry'
import { QUARTER, type Spot } from '../room/outline'
import { wrap, type Case } from './joinery'
import { FRONT, OUT } from './sides'

/** From the top down, for a board that is 90 high: a wave that catches the light, a
 * plain band, a round one, and a hollow that goes back to the wall. */
const profile: Spot[] = [
  [-14, 90],
  [4, 90],
  [4, 87, -QUARTER],
  [9, 81, QUARTER],
  [14, 75],
  [16, 75],
  [16, 34],
  [16, 34, 0.8],
  [16, 23],
  [14, 23, -QUARTER],
  [0, 5],
  [0, 0],
  [-20, 0],
]

/** The moulding around the lowest board, which the last uprights stand on. */
export function base(mesh: Mesh, { end, rear, foot }: Case) {
  wrap(mesh, profile, {
    ...{ end: end + OUT, front: FRONT, rear, at: foot },
    shift: [0.37, 0.7],
  })
}
