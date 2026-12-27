import type { Mesh } from '../geometry'
import { FASCIA, GRAIN, type Case } from './joinery'

/** From the middle to either side, and from the board over the books up: a little less
 * than the card, which hangs askew. */
const WIDE = 75
const [LOW, HIGH] = [-14, 34]
/** Right behind the card. */
const FRONT = 42

/** The block that the card with the index is on. From in front of the books that hides it,
 * and from the side the card would hang in the air without it. */
export function holder(mesh: Mesh, { top }: Case) {
  mesh.box(
    [-WIDE, top + LOW, FASCIA - 2],
    [WIDE, top + HIGH, FRONT],
    1.5,
    GRAIN[0],
    0.37,
  )
}
