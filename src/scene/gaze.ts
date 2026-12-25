/** Across from the books (-1 is left, 1 is right), and how many shelves down. */
export type Way = readonly [across: number, down: number]

/** How slowly the shelf glides to where the reader looks. */
const GLIDE = 110

/** Where in the bookcase the reader is looking. It starts at the books. */
export class Gaze {
  at: Way = [0, 0]
  private goal: Way = [0, 0]
  /** Whether a finger has hold of the shelf. */
  private held = false

  /** Goes there, or is there at once when it is `held`. */
  to(way: Way, held = false) {
    this.goal = way
    this.held = held
    if (held) this.at = way
  }

  rest() {
    this.to([0, 0], true)
    this.held = false
  }

  /** Whether it has further to go. */
  step(ms: number, still: boolean) {
    const away = this.at.map((n, i) => n - this.goal[i])
    if (this.held || !away.some(Boolean)) return false
    const left = still ? 0 : Math.exp(-ms / GLIDE)
    if (away.every((n) => Math.abs(n * left) < 0.002)) this.at = this.goal
    else
      this.at = [0, 1].map((i) => this.goal[i] + away[i] * left) as [
        number,
        number,
      ]
    return this.at !== this.goal
  }
}
