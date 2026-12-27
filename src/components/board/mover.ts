import { animateBooks } from '../../lib/bookAnimation'
import {
  grownAt,
  LARGEST,
  leastOf,
  placed,
  rangeOf,
  waysOf,
  type Way,
} from './hanging'
import {
  followTo,
  reached,
  swingTo,
  WALKS_ON,
  walkTo,
  type Gliding,
} from './gliding'
import {
  between,
  both,
  reachFrom,
  restOf,
  type Point,
  type Range,
  type Span,
} from './rest'
import { StepBack } from './stepBack'

/** Past its end the wall gives so much at the most, and less and less on the way. */
const GIVES = 46
const STIFF = 3
/** Nobody can tell this from standing still, nor this much from being as large. */
const STILL = 4
const SAME = 0.01
/** Without any movement for so long, a wheel or a key has done its work. */
const QUIET = 140
/** Any smaller, and a finger is larger than what it means to press. */
const SMALL = 0.6
/** The wall ends sooner around a board that gets smaller. A finger that goes on from there
 * never has to come back by more than this first. */
const PAST = 100

/** Whether the reader stands in front of the shelf, or is on the way there or back. The
 * scene moves the board then. */
export const isAway = (view: HTMLElement) =>
  !!view.closest('[data-drawn]:not([data-drawn="board"])')

/**
 * Moves the board on its wall, makes it larger and smaller, and steps back from it on the
 * way. Hands, wheels and keys all come through here, for what is drawn under the writing
 * to go along in the same picture. It is an ordinary scroller for whatever looks for a
 * line. Only what a scroller can't do is done by one transform of it: less than a pixel,
 * past the end, and further back. How large the board is, is one of `.board-room` in it.
 * So nothing is laid out anew.
 */
export class Mover {
  /** Where it is, to less than a pixel, and past the end if it is held there. */
  at: Point = [0, 0]
  /** Where that is on the screen, as the wall gives less and less past its end. */
  seen: Point = [0, 0]
  /** How many times as large as usual the reader has it there. It stays like that. */
  zoom = 1
  /** Told of each picture in which it was moved. */
  onShow = () => {}
  /** Told when it has come to rest, and when it is laid out anew at rest. */
  onRest = () => {}
  /** From where to where across the room there is something written. */
  written = (): Span => [-Infinity, Infinity]
  /** Where it is at its usual size with that spot of the room in front of the reader. */
  front = (spot: Point) => spot
  private view: HTMLElement
  /** The wall right around the board, and the board. */
  private room: HTMLElement
  private board: HTMLElement
  private stand = new StepBack()
  /** How large it is by now where it is `at`. The next picture shows both. */
  private size = 1
  private isHeld = false
  /** With two fingers. Nobody steps back then, for what is under each of them to stay
   * there. */
  private isPinched = false
  private glides?: Gliding
  /** Where the scroller was put, or found, and where it was in the last picture. */
  private put: Point = [0, 0]
  private shown: Point = [0, 0]
  /** From where to where a wheel or a key moves it, until that has done its work. */
  private pushed?: [Span, Span]
  private over = new AbortController()
  private frame = 0
  private last = 0
  private quiet = 0

  constructor(view: HTMLElement, size = 1) {
    this.view = view
    this.room = view.querySelector('.board-room')!
    this.board = view.querySelector('.whiteboard')!
    this.size = size
    this.enlarged()
    const { signal } = this.over
    view.addEventListener('scroll', this.wake, { passive: true, signal })
  }

  get scale() {
    return this.stand.scale
  }
  /** Whether it goes somewhere by itself, and anyone can see that. */
  get isGliding() {
    const { glides, at, size } = this
    if (!glides) return false
    const isFar = at.some((n, i) => Math.abs(n - glides.to[i]) > STILL)
    return isFar || Math.abs(size / glides.size - 1) > SAME
  }
  get isMoving() {
    return !!(this.frame || this.isHeld || this.glides)
  }
  private ways() {
    return waysOf(this.view, this.room, this.board)
  }
  /** How far it can be moved, across and down. */
  private ranges(ways = this.ways(), size = this.size): [Range, Range] {
    const [across, down] = ways
    const [first, last] = this.written()
    const middle = (x: number) => placed(x, size, across) - across.sight / 2
    return [
      rangeOf(across, size, [middle(first), middle(last)]),
      rangeOf(down, size),
    ]
  }
  /** Whether there is more of the board above or below what is in sight. */
  get isTall() {
    const [, { before, size, after, sight }] = this.ways()
    return before + size * this.zoom + after - sight > 1
  }
  /** Whether it is so small that a finger can't press what it means to. */
  get isSmall() {
    return this.zoom < SMALL
  }
  /** How large it is once it has got to where it goes by itself. */
  get goal() {
    return this.glides?.size ?? this.size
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

  /** Takes hold of it wherever it is, with one finger or two. */
  hold(isPinched = false) {
    this.find()
    this.glides = undefined
    this.isHeld = true
    this.isPinched = isPinched
    if (isPinched) this.stand.stay()
    this.wake()
  }
  /** Moves it along with a hand. */
  drag([x, y]: Point) {
    this.at = [this.at[0] + x, this.at[1] + y]
    this.wake()
  }
  /** Makes it `by` times as large while it is held, around what is at that spot of the
   * screen. */
  pinch(by: number, spot: Point) {
    if (isAway(this.view)) return
    // The fingers were there before the reader had come to the board.
    if (!this.isHeld) this.hold(true)
    const ways = this.ways()
    this.stepIn(ways)
    this.grow(this.sized(this.size, by, ways), this.inView(spot), ways)
    const ranges = this.ranges(ways)
    this.at = both((i) => {
      const [first, last] = ranges[i].wall
      return between(this.at[i], first - PAST, last + PAST)
    })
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
    this.isHeld = this.isPinched = false
    if (!animateBooks() || isAway(this.view)) {
      this.at = to
      return this.halt()
    }
    this.pushed = this.glides = undefined
    // One that is only put down is at rest right away.
    const isThere = to.every((n, i) => Math.abs(n - this.at[i]) < 1)
    if (isThere && !speed.some(Boolean)) this.at = to
    else this.glides = swingTo(this.at, to, this.size, speed)
    this.wake()
  }
  /** Goes there, and is that large then. */
  goTo(to: Point, size = 1) {
    this.find()
    if (size === this.size) return this.glide(to)
    this.isHeld = this.isPinched = false
    this.pushed = undefined
    if (!animateBooks() || isAway(this.view)) {
      this.at = to
      this.size = size
      return this.halt()
    }
    this.stepIn(this.ways())
    this.glides = walkTo(this.at, to, [this.size, size])
    this.wake()
  }
  /** Walks up to that spot of the screen until it is as large as usual there. */
  come(spot: Point) {
    if (isAway(this.view)) return
    this.find()
    const ways = this.ways()
    this.stepIn(ways)
    const at = this.inView(spot)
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
  /** Moves it on by so much with a wheel or a key, as far as there is any more of it. It
   * is almost there after three times as long as `slowly`, in milliseconds. */
  push(way: Point, slowly: number) {
    if (this.isHeld || isAway(this.view) || !way.some(Boolean)) return
    this.find()
    const { at, size, goal } = this
    // Whoever walks up to it gets there, and as close as they were going to.
    const isWalk = goal !== size
    // More of the same goes on from where that would have ended.
    const from = ((this.pushed || isWalk) && this.glides?.to) || at
    const ranges = this.ranges(this.ways(), goal)
    const begins = isWalk ? from : at
    const ways = (this.pushed ??= both((i) => reachFrom(begins[i], ranges[i])))
    const to = both((i) => between(from[i] + way[i], ...ways[i]))
    if (!animateBooks()) this.at = to
    else if (isWalk) this.glides = walkTo(at, to, [size, goal], WALKS_ON)
    else this.glides = followTo(at, to, size, slowly)
    this.wake()
  }
  /** The same for how large it is: `by` times as large, around what is at that spot of the
   * screen, or at once if it isn't done `slowly`. */
  enlarge(by: number, spot: Point, slowly: number) {
    if (this.isHeld || isAway(this.view)) return
    this.find()
    const ways = this.ways()
    this.stepIn(ways)
    const { at, size: was, glides } = this
    // More of the same goes on from how large it would have got, but what is done at once
    // from how large it is seen.
    const size = this.sized((slowly && glides?.size) || was, by, ways)
    this.glides = this.pushed = undefined
    // Two fingers on a trackpad also push it, by turns. Nobody steps back from that.
    this.isPinched = !slowly
    const grown = grownAt(at, size / was, this.inView(spot), ways)
    const ranges = this.ranges(ways, size)
    const to = both((i) => between(grown[i], ...ranges[i].wall))
    if (slowly && animateBooks())
      this.glides = walkTo(at, to, [was, size], slowly)
    else [this.at, this.size] = [to, size]
    this.wake()
  }
  /** It stands still where it is, and nobody has stepped back from it. */
  halt() {
    this.find()
    this.pushed = undefined
    cancelAnimationFrame(this.frame)
    this.frame = this.last = 0
    this.isHeld = this.isPinched = false
    this.glides = undefined
    this.settle()
  }
  /** Between two dots of the screen the writing would be blurred. */
  private settle() {
    const ranges = this.ranges()
    this.isPinched = false
    this.stand.rest()
    this.at = both((i) => between(Math.round(this.at[i]), ...ranges[i].wall))
    this.show()
    this.shown = this.at
    this.onRest()
  }
  stop() {
    cancelAnimationFrame(this.frame)
    this.over.abort()
  }
  /** Tells where it is by now, as when it has been laid out anew. */
  tell() {
    this.find()
    this.onShow()
    if (!this.isMoving) this.onRest()
  }

  /** Someone else may have moved it, as when something comes or grows on it. */
  find() {
    const { scrollLeft, scrollTop } = this.view
    const slip = [scrollLeft - this.put[0], scrollTop - this.put[1]]
    this.put = [scrollLeft, scrollTop]
    // Once its keyboard is there, a phone looks for the pen as well, wherever that is on
    // the way.
    if (this.glides?.isToPen) slip[0] = 0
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

  /** Where a spot of the screen is in the view. */
  private inView([x, y]: Point): Point {
    const { offsetLeft, offsetTop, parentElement } = this.view
    const { left, top } = parentElement!.getBoundingClientRect()
    return [x - left - offsetLeft, y - top - offsetTop]
  }
  /** How large it gets that is made `by` times as large, and no more than that. */
  private sized(size: number, by: number, ways: [Way, Way]) {
    const to = size * by
    const least = Math.min(size, leastOf(ways))
    // As many steps back as there were forth end at the usual size, to the last digit.
    if (Math.abs(to - 1) < 1e-6) return 1
    return between(to, least, Math.max(size, LARGEST))
  }
  private grow(size: number, around: Point, ways: [Way, Way]) {
    this.at = grownAt(this.at, size / this.size, around, ways)
    this.size = size
  }
  /** Whoever has stepped back from it stays there, and has it that much smaller now. So
   * nothing moves. */
  private stepIn(ways: [Way, Way]) {
    const { scale } = this
    if (scale === 1) return
    const middle = both((i) => ways[i].sight / 2)
    this.grow(this.size * scale, middle, ways)
    this.stand.rest()
  }
  private enlarged() {
    const { size, room } = this
    if (size === this.zoom) return
    room.style.transform = size === 1 ? '' : `scale(${size})`
    this.zoom = size
  }
  private show() {
    const { view, size } = this
    const ways = this.ways()
    const ranges = this.ranges(ways)
    // All of the step back is for whoever has it as large as usual.
    const least = leastOf(ways)
    this.stand.length = between((size - least) / (1 - least), 0, 1)
    const { scale } = this
    // First, for the scroller to have room for where it goes.
    this.enlarged()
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
    // `usePullToRefresh` asks for it.
    const top = String(ranges[1].wall[0])
    if (view.dataset.top !== top) view.dataset.top = top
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
      const { at, size, isThere } = reached(glides, now)
      ;[this.at, this.size] = [at, size]
      if (isThere) this.glides = undefined
    }
    const [x, y] = both((i) => this.at[i] - this.shown[i])
    // Getting larger or smaller takes it far through the scroller, but nowhere else.
    const isSized = this.size !== this.zoom
    const moved = isSized ? 0 : Math.hypot(x, y)
    this.shown = this.at
    const isBusy = isSized || moved || glides || this.isHeld
    this.quiet = isBusy ? 0 : this.quiet + ms
    if (animateBooks() && !this.isPinched) {
      const field = document.activeElement?.matches('input, textarea')
      const stays = isSized || (!!field && !this.isHeld)
      this.stand.step(moved, ms, this.isHeld, stays)
    }
    this.show()
    if (this.isHeld || this.glides || this.stand.back || this.quiet < QUIET)
      return this.wake()
    this.last = 0
    this.pushed = undefined
    this.settle()
  }
}
