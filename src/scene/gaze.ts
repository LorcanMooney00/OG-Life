/** Across from the books (-1 is left, 1 is right), and how many shelves down. */
export type Way = readonly [across: number, down: number]
/** Under a finger, or let go of with a glide that takes about this long. */
export type Motion = { held?: boolean; glide?: number }

/** How slowly the shelf glides to where the reader looks. */
const GLIDE = 110

/** Where in the bookcase the reader is looking. It starts at the books. */
export class Gaze {
  at: Way = [0, 0]
  private goal: Way = [0, 0]
  private motion: Motion = {}

  /** Goes there, or is there at once when it is `held`. */
  to(way: Way, motion: Motion = {}) {
    this.goal = way
    this.motion = motion
    if (motion.held) this.at = way
  }

  /** Is there from the start. */
  rest(at: Way = [0, 0]) {
    this.at = this.goal = at
    this.motion = {}
  }

  /** Whether it has further to go. */
  step(ms: number, still: boolean) {
    const { held, glide } = this.motion
    const away = this.at.map((n, i) => n - this.goal[i])
    if (held || !away.some(Boolean)) return false
    // What a finger has set going runs out by itself, as on any page.
    const left = still && !glide ? 0 : Math.exp(-ms / (glide ?? GLIDE))
    if (away.every((n) => Math.abs(n * left) < 0.002)) this.at = this.goal
    else
      this.at = [0, 1].map((i) => this.goal[i] + away[i] * left) as [
        number,
        number,
      ]
    return this.at !== this.goal
  }
}
