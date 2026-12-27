import { Mover as Hand } from '../../lib/hands/mover'
import { both, type Point, type Range, type Span } from '../../lib/hands/rest'
import { leastOf, placed, rangeOf, type Way } from './hanging'
import { Scroller } from './scroller'

/** Any smaller, and a finger is larger than what it means to press. */
const SMALL = 0.6

/** Whether the reader stands in front of the shelf, or is on the way there or back. The
 * scene moves the board then. */
export const isAway = (view: HTMLElement) =>
  !!view.closest('[data-drawn]:not([data-drawn="board"])')

/** Moves the board on its wall, and makes it larger and smaller, with what is drawn under
 * the writing. */
export class Mover extends Hand<Way> {
  /** From where to where across the room there is something written. */
  written = (): Span => [-Infinity, Infinity]
  /** Where it is at its usual size with that spot of the room in front of the reader. */
  front = (spot: Point) => spot
  private view: HTMLElement
  private over = new AbortController()

  constructor(view: HTMLElement, size = 1) {
    super(new Scroller(view), size)
    this.view = view
    const { signal } = this.over
    view.addEventListener('scroll', this.wake, { passive: true, signal })
  }
  stop() {
    super.stop()
    this.over.abort()
  }

  protected get isAway() {
    return isAway(this.view)
  }
  protected leastOf(ways: [Way, Way]) {
    return leastOf(ways)
  }
  protected wallOf([across, down]: [Way, Way], size: number): [Range, Range] {
    const [first, last] = this.written()
    const middle = (x: number) => placed(x, size, across) - across.sight / 2
    return [
      rangeOf(across, size, [middle(first), middle(last)]),
      rangeOf(down, size),
    ]
  }
  protected ends([, down]: [Range, Range]) {
    const { dataset } = this.view
    // `usePullToRefresh` asks for it.
    const top = String(down.wall[0])
    if (dataset.top !== top) dataset.top = top
  }

  /** Whether there is more of the board above or below what is in sight. */
  get isTall() {
    const [, { before, size, after, sight }] = this.stage.ways()
    return before + size * this.zoom + after - sight > 1
  }
  /** Whether it is so small that a finger can't press what it means to. */
  get isSmall() {
    return this.zoom < SMALL
  }
  /** How large it is the next time. One that they only wanted to see all of is as large as
   * usual again. */
  get later() {
    return this.goal < SMALL ? 1 : this.goal
  }
  /** Whether nothing more is above what is in sight. From there a finger pulls the page
   * down. */
  get isAtTop() {
    return this.at[1] < this.ranges()[1].wall[0] + 1
  }

  /** Walks up to that spot of the screen until it is as large as usual there. */
  come(spot: Point) {
    if (this.isAway) return
    this.find()
    const ways = this.stage.ways()
    this.stepIn(ways)
    const at = this.stage.inView(spot)
    const under = both((i) => {
      const { from } = ways[i]
      return from + (at[i] + this.at[i] - from) / this.size
    })
    this.goTo(this.front(under))
  }
  /** Goes there with whoever writes on a line. */
  goToPen(to: Point, size: number) {
    this.goTo(to, size)
    if (this.glides) this.glides.isToPen = true
  }
}
