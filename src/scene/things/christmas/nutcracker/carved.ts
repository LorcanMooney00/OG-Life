import { clamp } from '../../../easing'
import type { Mesh, Point } from '../../../geometry'
import { add } from '../../shapes'
import { skin } from '../globe/forms'

/** How many spots there are across each lock. */
const FINE = 4

export type Carved = {
  /** How many locks lie side by side, and how many spots there are down each. */
  locks: number
  rows: number
  /** How far they wave to one side on the way down, in locks. */
  sway: (down: number) => number
  /** How deep the cuts between them are. */
  deep: number
  /** The wood before it is cut, from its left to its right and down. `out` is how far a
   * lock sticks out of it there, and `own` how near the middle of that lock is, from 0 to
   * 1. */
  at: (across: number, down: number, out: number, own: number) => Point
}

/** Hair that is carved into locks, and painted white. The cuts are along the mesh, or
 * they would come and go. */
export function carved(mesh: Mesh, { locks, rows, sway, deep, at }: Carved) {
  const own = (u: number) => Math.abs(Math.sin(Math.PI * u * locks)) ** 0.7
  const spot = (u: number, v: number) => {
    const [down, much] = [1 - v, own(u)]
    const across = clamp(u * (1 + 1 / locks) + (sway(down) - 0.5) / locks)
    return at(across, down, deep * much, much)
  }
  const open = (u: number) => 0.6 + 0.4 * own(u)
  add(mesh, (m) => skin(m, [locks * FINE, rows], spot, open), { tone: 'snow1' })
}
