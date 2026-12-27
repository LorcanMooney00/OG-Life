/** How long a turn from the books to the board takes, or back. */
const PACE = 1800
/** They are up to speed after this part of that, and come to rest over the last one. */
const UP = 0.25
const DOWN = 0.35
/** The rest of the way, for somebody who does not want to wait for it. */
export const HURRY = 170
/** So much of the time that one picture took counts at once, in milliseconds. */
const LONG = 40
/** But it is never further behind the clock than by this part of the turn, or a slow
 * device would take seconds. It shows fewer pictures, and arrives as soon. */
const LATE = 0.08

/** How fast somebody is on the way up to speed, from 0 to 1, and how far they have come. */
const speedAt = (t: number) => t * (2 - t)
const goneBy = (t: number) => t * t * (1 - t / 3)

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

  /** Sets off from wherever it is and as fast as it goes, so it never jumps. */
  go(to: number, { pace = PACE } = {}) {
    const time = pace * Math.max(0.5, Math.sqrt(Math.abs(to - this.at)))
    const { at: from, speed } = this
    this.move = { from, to, speed, time, gone: 0, clock: 0, isSlow: false }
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
    // It speeds up from the first moment, as a tap wants an answer, while the speed that it
    // had runs out. In between it goes evenly, so nothing on the way is any faster.
    const [up, down] = [Math.min(1, t / UP), Math.min(1, (1 - t) / DOWN)]
    const had = speed * time
    const even = (to - from - (had * UP) / 3) / (1 - (UP + DOWN) / 3)
    const come =
      UP * goneBy(up) +
      Math.max(0, Math.min(t, 1 - DOWN) - UP) +
      DOWN * (goneBy(1) - goneBy(down))
    this.at = from + had * UP * (up - goneBy(up)) + even * come
    const goes = Math.min(speedAt(up), speedAt(down))
    this.speed = (had * (1 - speedAt(up)) + even * goes) / time
    return true
  }
}
