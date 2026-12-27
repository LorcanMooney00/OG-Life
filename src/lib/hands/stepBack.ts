/** How large the wall is for whoever has stepped back all the way. That is nearly as far
 * as away from the books, and one sees where the columns on either side begin. */
const SMALLEST = 0.87
/** So little is no movement yet, and this much more is all of one. */
const TINY = 8
const FAR = 120
/** This slow it is as good as at rest, and this fast it is moving. In pixels for each
 * millisecond. */
const REST = 0.04
const FAST = 0.45
/** How slowly it steps back, and closer again: it is almost there after three times
 * as long. */
const BACK = 65
const CLOSER = 95

const part = (n: number) => Math.max(0, Math.min(1, n))
const smooth = (n: number) => n * n * (3 - 2 * n)

/**
 * Whoever moves the wall steps back a little, the further it goes, and closer again
 * when it comes to rest.
 */
export class StepBack {
  /** How far back one stands, from 0 to 1. */
  back = 0
  /** How much of the step there is, from 0 to 1: none for whoever sees all of the board
   * already. */
  length = 1
  private gone = 0
  private speed = 0

  get scale() {
    return 1 - (1 - SMALLEST) * this.back * this.length
  }

  /** The wall was moved so far in so many milliseconds. A hand that `holds` it still
   * stays where it is, and nobody steps back who `stays`, as somebody who writes. */
  step(moved: number, ms: number, holds: boolean, stays: boolean) {
    this.gone += moved
    this.speed += (moved / ms - this.speed) * (1 - Math.exp(-ms / 50))
    const isFast = holds ? 1 : part((this.speed - REST) / (FAST - REST))
    const goal = stays ? 0 : smooth(part((this.gone - TINY) / FAR)) * isFast
    const slowly = goal > this.back ? BACK : CLOSER
    this.back += (goal - this.back) * (1 - Math.exp(-ms / slowly))
    if (!goal && this.back < 0.004) this.back = 0
  }

  /** Whoever moves the wall takes hold of it, and stays where they are until they let go. */
  stay() {
    this.speed = 0
  }
  /** The next movement begins from here. */
  rest() {
    this.back = this.gone = this.speed = 0
  }
}
