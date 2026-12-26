/** How long a turn from the books to the board takes, or back. */
const PACE = 1800
/** The rest of the way, for somebody who does not want to wait for it. */
export const HURRY = 170
/** So much of the time that one picture took counts at once, in milliseconds. */
const LONG = 40
/** But it is never further behind the clock than by this part of the turn, or a slow
 * device would take seconds. It shows fewer pictures, and arrives as soon. */
const LATE = 0.08

/** How far the reader has turned from the books to the board beside them. */
export class Turn {
  /** 0 is at the books, and 1 at the board. */
  at = 0
  /** How fast that changes, in a millisecond. */
  private speed = 0
  private move = {
    ...{ from: 0, to: 0, speed: 0, time: 0, gone: 0, clock: 0 },
    /** Whether there was a slow picture yet. The first one, which often comes right
     * at the start, stops the clock, and nothing of the way is skipped for it. */
    isSlow: false,
  }

  /** Is there without a move. */
  rest(at: number) {
    this.at = at
    this.speed = 0
    this.move.time = 0
  }

  /** Sets off from wherever it is and as fast as it goes, so it never jumps, or
   * stands still for a while `before` that. */
  go(to: number, { pace = PACE, before = 0 } = {}) {
    const time = pace * Math.max(0.5, Math.sqrt(Math.abs(to - this.at)))
    const { at: from, speed } = this
    const gone = -before
    this.move = { from, to, speed, time, gone, clock: gone, isSlow: false }
  }

  /** Where it goes. */
  get goal() {
    return this.move.time ? this.move.to : this.at
  }

  /** How long it still takes to get there, in milliseconds. */
  get left() {
    return Math.max(0, this.move.time - this.move.gone)
  }

  /** Goes on by as long as the last picture took. Says whether it has further to go. */
  step(ms: number) {
    // TRIAL: held still for pictures, see `trial`.
    if ('stage' in globalThis && this.move.time) {
      this.at = 0.5
      return true
    }
    const { from, to, speed, time, gone } = this.move
    if (!time) return false
    const some = Math.min(ms, LONG)
    const clock = (this.move.clock += this.move.isSlow ? ms : some)
    this.move.isSlow ||= ms > LONG
    this.move.gone = Math.max(gone + some, clock - LATE * time)
    const t = Math.max(0, Math.min(1, this.move.gone / time))
    if (t === 1) {
      this.rest(to)
      return false
    }
    // It speeds up from the first moment, as a tap wants an answer, and keeps the
    // speed that it had.
    const far = to - from
    const v = speed * time
    const [a, b] = [3 * far - 2 * v, v - 2 * far]
    this.at = from + t * (v + t * (a + t * b))
    this.speed = (v + t * (2 * a + t * 3 * b)) / time
    return true
  }
}
