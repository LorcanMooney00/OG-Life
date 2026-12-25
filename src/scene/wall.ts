import type { Point } from './geometry'

/** How long a look from the books up to the board takes, or back down. */
const PACE = 850
/** The rest of the way, for somebody who does not want to wait for it. */
export const HURRY = 170
/** How much smaller all of it is halfway, as the reader takes a step back. */
const SMALLER = 0.94
/** How high the bookcase is, in screens from the middle of the books. At rest its
 * top is just out of sight, also from further back. */
const TOP = 0.62

/**
 * The wall over the bookcase and the board on it, which is the Overview. Nothing
 * of it is drawn on the canvas: that ends at the cornice, and from there up it is
 * the page itself, moved along with the shelves.
 */
export class Wall {
  /** Where the reader looks: 0 is at the books, and 1 at the board. */
  at = 0
  /** How fast that changes, in a millisecond. */
  private speed = 0
  private move = { from: 0, to: 0, speed: 0, time: 0, gone: 0 }
  private hung?: { page: HTMLElement; canvas: HTMLElement; foot: number }

  /** Looks there without a move. */
  rest(at: number) {
    this.at = at
    this.speed = 0
    this.move.time = 0
  }

  /** Sets off from wherever it is and as fast as it goes, so it never jumps. */
  go(to: number, pace = PACE) {
    const time = pace * Math.max(0.5, Math.sqrt(Math.abs(to - this.at)))
    this.move = { from: this.at, to, speed: this.speed, time, gone: 0 }
  }

  /** Whether it has further to go. */
  step(ms: number) {
    const { from, to, speed, time } = this.move
    if (!time) return false
    const t = Math.min(1, (this.move.gone += ms) / time)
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

  /** Lets the page go along, until `leave`. */
  hang(page: HTMLElement, canvas: HTMLElement) {
    this.leave()
    page.parentElement!.setAttribute('data-looking', '')
    page.style.willChange = 'transform'
    const foot = page.querySelector<HTMLElement>(':scope > .wall-foot')!
    this.hung = { page, canvas, foot: foot.offsetHeight }
  }

  /** The page is an ordinary one again. */
  leave() {
    if (!this.hung) return
    const { page, canvas } = this.hung
    page.parentElement?.removeAttribute('data-looking')
    page.style.willChange = page.style.transform = ''
    canvas.style.clipPath = ''
    this.hung = undefined
  }

  get isHung() {
    return !!this.hung
  }

  /** How high the middle of the board hangs over the middle of the books. */
  private high(height: number) {
    return (TOP + 0.5) * height + (this.hung?.foot ?? 0)
  }

  /** How far this moves the shelves up, and back. */
  shift(height: number, eye: number): [up: number, back: number] {
    if (!this.at) return [0, 0]
    const away = Math.sin(Math.PI * Math.max(0, Math.min(1, this.at)))
    return [-this.at * this.high(height), -eye * (1 / SMALLER - 1) * away]
  }

  /**
   * Moves the page to where the shelves are seen from, and ends the canvas at the
   * cornice. Says whether any of the bookcase is still in sight.
   */
  follow([x, y, z]: Point, height: number, eye: number) {
    if (!this.hung) return true
    const { page, canvas } = this.hung
    const near = eye / (eye - z)
    const up = y + this.high(height)
    page.style.transform = `scale(${near}) translate(${x}px, ${-up}px)`
    // A hair above the edge of the cornice, so that no light gets in between.
    const cornice = height / 2 - near * (y + TOP * height) - 0.5
    canvas.style.clipPath = `inset(${Math.max(0, cornice)}px 0 0)`
    return cornice < height
  }
}
