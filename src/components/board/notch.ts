/** So much further than its usual size, as a factor, the board has to be pulled to go on
 * from there. */
const HOLDS = 1.05

/**
 * Whoever comes back to the usual size of the board finds it again, as it holds there for
 * a moment. Whoever begins there feels none of that.
 */
export class Notch {
  /** How large it would be by now, while it holds. */
  private tried = 0

  /** How large a board of that size gets that is made `by` times as large. */
  next(size: number, by: number) {
    const to = size * by
    if (this.tried) this.tried *= by
    else if (size < 1 ? to >= 1 : size > 1 && to <= 1) this.tried = to
    const { tried } = this
    if (!tried) return to
    if (tried < HOLDS && tried > 1 / HOLDS) return 1
    this.leave()
    return tried > 1 ? tried / HOLDS : tried * HOLDS
  }
  /** The next movement begins from here. */
  leave() {
    this.tried = 0
  }
}
