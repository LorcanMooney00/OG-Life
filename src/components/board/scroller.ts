import { waysOf } from './hanging'
import { between, both, type Point, type Range } from './rest'

/** Past its end the wall gives so much at the most, and less and less on the way. */
const GIVES = 46
const STIFF = 3

/**
 * Shows the board where it is. It is an ordinary scroller for whatever looks for a line.
 * Only what a scroller can't do is done by one transform of it: less than a pixel, past
 * the end, and further back. How large the board is, is one of `.board-room` in it. So
 * nothing is laid out anew.
 */
export class Scroller {
  /** How large the board is shown. */
  zoom = 1
  private view: HTMLElement
  /** The wall right around the board, and the board. */
  private room: HTMLElement
  private board: HTMLElement
  /** Where the scroller was put, or found. */
  private put: Point = [0, 0]

  constructor(view: HTMLElement) {
    this.view = view
    this.room = view.querySelector('.board-room')!
    this.board = view.querySelector('.whiteboard')!
  }

  ways() {
    return waysOf(this.view, this.room, this.board)
  }
  /** Where a spot of the screen is in the view. */
  inView([x, y]: Point): Point {
    const { offsetLeft, offsetTop, parentElement } = this.view
    const { left, top } = parentElement!.getBoundingClientRect()
    return [x - left - offsetLeft, y - top - offsetTop]
  }
  /** Where it is, and how far someone else has moved it there, as when something comes or
   * grows on the board. */
  find(): { is: Point; slip: Point } {
    const { scrollLeft, scrollTop } = this.view
    const slip: Point = [scrollLeft - this.put[0], scrollTop - this.put[1]]
    this.put = [scrollLeft, scrollTop]
    return { is: [scrollLeft, scrollTop], slip }
  }
  enlarge(size: number) {
    if (size === this.zoom) return
    this.room.style.transform = size === 1 ? '' : `scale(${size})`
    this.zoom = size
  }
  /** Shows the board there, that large, and so much smaller for whoever has stepped back.
   * Says where that is on the screen, as the wall gives less and less past its end. */
  show(at: Point, size: number, scale: number, ranges: [Range, Range]): Point {
    const { view } = this
    // First, for the scroller to have room for where it goes.
    this.enlarge(size)
    const inside = both((i) => between(at[i], ...ranges[i].wall))
    this.put = both((i) => Math.round(inside[i]))
    if (view.scrollLeft !== this.put[0]) view.scrollLeft = this.put[0]
    if (view.scrollTop !== this.put[1]) view.scrollTop = this.put[1]
    this.put = [view.scrollLeft, view.scrollTop]
    const seen = both((i) => {
      const past = at[i] - inside[i]
      return inside[i] + past / (STIFF + Math.abs(past) / GIVES)
    })
    const [x, y] = both((i) => (this.put[i] - seen[i]) * scale)
    view.style.transform =
      x || y || scale < 1 ? `translate(${x}px, ${y}px) scale(${scale})` : ''
    // `usePullToRefresh` asks for it.
    const top = String(ranges[1].wall[0])
    if (view.dataset.top !== top) view.dataset.top = top
    return seen
  }
}
