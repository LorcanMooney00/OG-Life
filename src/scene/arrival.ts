/** How far the shelf has come to where it stands, from 0 to 1. It is on a spring, which
 * keeps its speed when it is turned back, so it never jumps. */
export class Arrival {
  at = 0
  private speed = 0

  rest(at: number) {
    this.at = at
    this.speed = 0
  }

  /** Goes on for so many milliseconds. Says whether it has further to go. */
  step(goal: number, pull: number, ms: number) {
    const t = ms / 1000
    const away = this.at - goal
    const push = (this.speed + pull * away) * t
    const ease = Math.exp(-pull * t)
    this.at = goal + (away + push) * ease
    this.speed = (this.speed - pull * push) * ease
    if (Math.abs(this.at - goal) > 0.001 || Math.abs(this.speed) > 0.01)
      return true
    this.rest(goal)
    return false
  }
}
