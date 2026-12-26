import { animateBooks } from '../../lib/bookAnimation'
import {
  between,
  both,
  glideAt,
  reachFrom,
  restOf,
  timeOf,
  type Point,
  type Range,
  type Span,
} from './rest'
import { StepBack } from './stepBack'

/** Past its end the wall gives so much at the most, and less and less on the way. */
const GIVES = 46
const STIFF = 3
/** Nobody can tell this from standing still. */
const STILL = 4
/** Without any movement for so long, a wheel or a key has done its work. */
const QUIET = 140

/** Whether the reader stands in front of the shelf, or is on the way there or back. The
 * scene moves the board then. */
export const isAway = (view: HTMLElement) =>
  !!view.closest('[data-drawn]:not([data-drawn="board"])')

/**
 * Moves the board on its wall, and steps back from it on the way. Hands, wheels and
 * keys all come through here, for what is drawn under the writing to go along in the
 * same picture. It is an ordinary scroller for whatever looks for a line.
 * Only what a scroller can't do is done by one transform: less than a pixel, past the
 * end, and further back. So nothing is laid out anew.
 */
export class Mover {
  /** Where it is, to less than a pixel, and past the end if it is held there. */
  at: Point = [0, 0]
  /** Where that is on the screen, as the wall gives less and less past its end. */
  seen: Point = [0, 0]
  /** Told of each picture in which it was moved. */
  onShow = () => {}
  /** From where to where across there is something written in the middle of the view. */
  written = (): Span => [-Infinity, Infinity]
  private view: HTMLElement
  /** The board, and the wall right around it. */
  private room: HTMLElement
  private stand = new StepBack()
  private isHeld = false
  private glides?: { to: Point; began: number; is: ((ms: number) => number)[] }
  /** Where the scroller was put, or found, and where it was in the last picture. */
  private put: Point = [0, 0]
  private shown: Point = [0, 0]
  /** From where to where a wheel or a key moves it, until that has done its work. */
  private pushed?: [Span, Span]
  private over = new AbortController()
  private frame = 0
  private last = 0
  private quiet = 0

  constructor(view: HTMLElement) {
    this.view = view
    this.room = view.querySelector('.board-room')!
    const { signal } = this.over
    view.addEventListener('scroll', this.wake, { passive: true, signal })
  }

  get scale() {
    return this.stand.scale
  }
  /** Whether it goes somewhere by itself, and anyone can see that. */
  get isGliding() {
    const { glides, at } = this
    return !!glides && at.some((n, i) => Math.abs(n - glides.to[i]) > STILL)
  }
  get isMoving() {
    return !!(this.frame || this.isHeld || this.glides)
  }
  /** How far it can be moved, across and down. */
  private ranges(): [across: Range, down: Range] {
    const { room, view } = this
    const range = (from: number, size: number, all: number, sight: number) => {
      const board: Span = [from, from + size - sight]
      return { written: board, board, wall: [0, all - sight] as Span }
    }
    const { scrollWidth, clientWidth, scrollHeight, clientHeight } = view
    const { offsetLeft, offsetTop, offsetWidth, offsetHeight } = room
    const across = range(offsetLeft, offsetWidth, scrollWidth, clientWidth)
    const [first, last] = this.written()
    const { board } = across
    const written: Span = [between(first, ...board), between(last, ...board)]
    return [
      { ...across, written },
      range(offsetTop, offsetHeight, scrollHeight, clientHeight),
    ]
  }
  /** Whether there is more of the board above or below what is in sight. */
  get isTall() {
    const [least, most] = this.ranges()[1].board
    return most - least > 1
  }

  /** Takes hold of it wherever it is. */
  hold() {
    this.find()
    this.glides = undefined
    this.isHeld = true
    this.wake()
  }
  /** Moves it along with a hand. */
  drag([x, y]: Point) {
    this.at = [this.at[0] + x, this.at[1] + y]
    this.wake()
  }
  /** Lets go of it, and it goes on as fast as the hand did, slower and slower. */
  letGo(speed: Point) {
    this.find()
    const ranges = this.ranges()
    this.glide(
      both((i) => restOf(this.at[i], speed[i], ranges[i])),
      speed,
    )
  }
  /** Goes there from where it is, as fast as it was at first. Where nobody stands in front
   * of it, it is there at once. */
  glide(to: Point, speed: Point = [0, 0]) {
    this.find()
    this.isHeld = false
    if (!animateBooks() || isAway(this.view)) {
      this.at = to
      return this.halt()
    }
    const is = both((i) => this.at[i]).map((from, i) =>
      glideAt(from, to[i], speed[i], timeOf(to[i] - from, speed[i])),
    )
    this.glides = { to, began: 0, is }
    this.pushed = undefined
    this.wake()
  }
  /** Moves it on by so much with a wheel or a key, as far as there is any more of it. It
   * is almost there after three times as long as `slowly`, in milliseconds. */
  push(way: Point, slowly: number) {
    if (this.isHeld || isAway(this.view) || !way.some(Boolean)) return
    this.find()
    const { at } = this
    // More of the same goes on from where that would have ended.
    const from = (this.pushed && this.glides?.to) || at
    const ranges = this.ranges()
    const ways = (this.pushed ??= both((i) => reachFrom(at[i], ranges[i])))
    const to = both((i) => between(from[i] + way[i], ...ways[i]))
    const is = both((i) => at[i] - to[i]).map(
      (left, i) => (ms: number) => to[i] + left * Math.exp(-ms / slowly),
    )
    if (animateBooks()) this.glides = { to, began: 0, is }
    else this.at = to
    this.wake()
  }
  /** It stands still where it is, and is as large as ever. Returns how large it was. */
  halt() {
    this.find()
    const { scale } = this
    this.pushed = undefined
    cancelAnimationFrame(this.frame)
    this.frame = this.last = 0
    this.isHeld = false
    this.glides = undefined
    this.settle()
    return scale
  }
  /** Between two dots of the screen the writing would be blurred. */
  private settle() {
    const ranges = this.ranges()
    this.stand.rest()
    this.at = both((i) => between(Math.round(this.at[i]), ...ranges[i].wall))
    this.show()
    this.shown = this.at
  }
  stop() {
    cancelAnimationFrame(this.frame)
    this.over.abort()
  }
  /** Tells where it is by now, as when it has been laid out anew. */
  tell() {
    this.find()
    this.onShow()
  }

  /** Someone else may have moved it, as when something comes or grows on it. */
  find() {
    const { scrollLeft, scrollTop } = this.view
    const slip = [scrollLeft - this.put[0], scrollTop - this.put[1]]
    this.put = [scrollLeft, scrollTop]
    const along = (at: Point) => both((i) => at[i] + slip[i])
    this.seen = along(this.seen)
    if (slip.every((n) => Math.abs(n) < 1)) return
    const { glides } = this
    this.pushed = undefined
    // Nobody steps back from a line that is looked for.
    this.shown = along(this.shown)
    if (!glides && !this.isHeld) {
      this.at = [...this.put]
      return
    }
    this.at = along(this.at)
    if (!glides) return
    glides.to = along(glides.to)
    glides.is = glides.is.map((is, i) => (ms) => is(ms) + slip[i])
  }
  private show() {
    const { view, scale } = this
    const ranges = this.ranges()
    const inside = both((i) => between(this.at[i], ...ranges[i].wall))
    this.put = both((i) => Math.round(inside[i]))
    if (view.scrollLeft !== this.put[0]) view.scrollLeft = this.put[0]
    if (view.scrollTop !== this.put[1]) view.scrollTop = this.put[1]
    this.put = [view.scrollLeft, view.scrollTop]
    this.seen = both((i) => {
      const past = this.at[i] - inside[i]
      return inside[i] + past / (STIFF + Math.abs(past) / GIVES)
    })
    const [x, y] = both((i) => (this.put[i] - this.seen[i]) * scale)
    view.style.transform =
      x || y || scale < 1 ? `translate(${x}px, ${y}px) scale(${scale})` : ''
    this.onShow()
  }
  private wake = () => {
    if (!this.frame) this.frame = requestAnimationFrame(this.step)
  }
  private step = (now: number) => {
    this.frame = 0
    // The scene has it now.
    if (isAway(this.view)) return void this.halt()
    const ms = this.last ? between(now - this.last, 1, 50) : 16
    this.last = now
    this.find()
    const { glides } = this
    if (glides) {
      glides.began ||= now - ms
      const at = both((i) => glides.is[i](now - glides.began))
      const isThere = at.every((n, i) => Math.abs(n - glides.to[i]) < 0.2)
      this.at = isThere ? glides.to : at
      if (isThere) this.glides = undefined
    }
    const [x, y] = both((i) => this.at[i] - this.shown[i])
    const moved = Math.hypot(x, y)
    this.shown = this.at
    this.quiet = moved || glides || this.isHeld ? 0 : this.quiet + ms
    if (animateBooks()) {
      const field = document.activeElement?.matches('input, textarea')
      this.stand.step(moved, ms, this.isHeld, !!field && !this.isHeld)
    }
    this.show()
    if (this.isHeld || this.glides || this.stand.back || this.quiet < QUIET)
      return this.wake()
    this.last = 0
    this.pushed = undefined
    this.settle()
  }
}
