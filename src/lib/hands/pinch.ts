import type { Held } from './drag'
import type { Mover } from './mover'
import { between, both, type Point } from './rest'

/** Two fingers mean to make something larger or smaller once they are so many pixels
 * further apart or closer together, and by such a part of how far apart they were. Until
 * then they only move it. */
const MEANT = 8
const CLEARLY = 0.04
/** From there on so much of it is only trembling. */
const TREMBLES = 2.5
/** Nearer to each other than this, a hair more would make it many times as large. */
const NEAR = 40

const middleOf = ([a, b]: Point[]) => both((i) => (a[i] + b[i]) / 2)
const apartOf = ([a, b]: Point[]) =>
  Math.max(NEAR, Math.hypot(a[0] - b[0], a[1] - b[1]))

/** What two of them need of it besides. */
type Pinched = Held & Pick<Mover, 'pinch'>

/** Two fingers that move something, and make it larger and smaller, so that what is under
 * them stays there. */
export class Pinch {
  private mover: Pinched
  private middle: Point
  /** How far apart they are, as far as that counts. */
  private apart: number
  private isMeant = false

  constructor(mover: Pinched, fingers: Point[]) {
    this.mover = mover
    this.middle = middleOf(fingers)
    this.apart = apartOf(fingers)
  }

  move(fingers: Point[]) {
    const { mover, middle: was, apart: before } = this
    const middle = middleOf(fingers)
    const apart = apartOf(fingers)
    const { scale } = mover
    mover.drag(both((i) => (was[i] - middle[i]) / scale))
    this.middle = middle
    if (this.isMeant) {
      this.apart = between(before, apart - TREMBLES, apart + TREMBLES)
      if (this.apart !== before) mover.pinch(this.apart / before, middle)
    } else if (Math.abs(apart - before) >= Math.max(MEANT, CLEARLY * before)) {
      this.isMeant = true
      // From here on, or it would jump that far.
      this.apart = apart
    }
  }

  /** Lets go of it, and it stays where it is, and that large. */
  leave() {
    this.mover.letGo([0, 0])
  }
}
