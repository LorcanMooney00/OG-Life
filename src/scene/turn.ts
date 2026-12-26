/** How long a turn from the books to the board takes, or back. */
const PACE = 1080
/** The rest of the way, for somebody who does not want to wait for it. */
export const HURRY = 170
/** So much of the time that one picture took counts at once, in milliseconds. After
 * a single slow one nothing of the way is skipped. */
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
  private move = { from: 0, to: 0, speed: 0, time: 0, gone: 0, clock: 0 }

  /** Is there without a move. */
  rest(at: number) {
    this.at = at
    this.speed = 0
    this.move.time = 0
  }

  /** Sets off from wherever it is and as fast as it goes, so it never jumps. */
  go(to: number, pace = PACE) {
    const time = pace * Math.max(0.5, Math.sqrt(Math.abs(to - this.at)))
    const { at: from, speed } = this
    this.move = { from, to, speed, time, gone: 0, clock: 0 }
  }

  /** Goes on by as long as the last picture took. Says whether it has further to go. */
  step(ms: number) {
    const { from, to, speed, time, gone } = this.move
    if (!time) return false
    const clock = (this.move.clock += ms)
    this.move.gone = Math.max(gone + Math.min(ms, LONG), clock - LATE * time)
    const t = Math.min(1, this.move.gone / time)
    if (t === 1) {
      this.rest(to)
      return false
    }
    // The smoothest way there is from one place and speed to a standstill.
    const far = to - from
    const v = speed * time
    const [a, b, c] = [10 * far - 6 * v, 8 * v - 15 * far, 6 * far - 3 * v]
    this.at = from + t * (v + t * t * (a + t * (b + t * c)))
    this.speed = (v + t * t * (3 * a + t * (4 * b + t * 5 * c))) / time
    return true
  }
}
