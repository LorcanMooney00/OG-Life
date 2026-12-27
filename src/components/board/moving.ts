import { animateBooks } from '../../lib/bookAnimation'
import { reached, type Gliding } from './gliding'
import { leastOf, placed, rangeOf } from './hanging'
import { between, both, type Point, type Range, type Span } from './rest'
import { Scroller } from './scroller'
import { StepBack } from './stepBack'

/** Nobody can tell this from standing still, nor this much from being as large. */
const STILL = 4
const SAME = 0.01
/** Without any movement for so long, a wheel or a key has done its work. */
const QUIET = 140
/** Any smaller, and a finger is larger than what it means to press. */
const SMALL = 0.6

/** Whether the reader stands in front of the shelf, or is on the way there or back. The
 * scene moves the board then. */
export const isAway = (view: HTMLElement) =>
  !!view.closest('[data-drawn]:not([data-drawn="board"])')

/**
 * The board from one picture to the next, until it has come to rest: where it is, how large,
 * and how far the reader has stepped back from it on the way. What there is to do with it is
 * in `Mover`.
 */
export class Moving {
  /** Where it is, to less than a pixel, and past the end if it is held there. */
  at: Point = [0, 0]
  /** Where that is on the screen, as the wall gives less and less past its end. */
  seen: Point = [0, 0]
  /** Told of each picture in which it was moved. */
  onShow = () => {}
  /** Told when it has come to rest, and when it is laid out anew at rest. */
  onRest = () => {}
  /** From where to where across the room there is something written. */
  written = (): Span => [-Infinity, Infinity]
  protected view: HTMLElement
  protected scroller: Scroller
  protected stand = new StepBack()
  /** How large it is by now where it is `at`. The next picture shows both. */
  protected size: number
  protected isHeld = false
  /** With two fingers. Nobody steps back then, for what is under each of them to stay
   * there. */
  protected isPinched = false
  protected glides?: Gliding
  /** From where to where a wheel or a key moves it, until that has done its work. */
  protected pushed?: [Span, Span]
  /** Where it was in the last picture. */
  private shown: Point = [0, 0]
  private over = new AbortController()
  private frame = 0
  private last = 0
  private quiet = 0

  constructor(view: HTMLElement, size = 1) {
    this.view = view
    this.scroller = new Scroller(view)
    this.size = size
    this.scroller.enlarge(size)
    const { signal } = this.over
    view.addEventListener('scroll', this.wake, { passive: true, signal })
  }

  /** How many times as large as usual the reader has it there. It stays like that. */
  get zoom() {
    return this.scroller.zoom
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
  /** Whether there is more of the board above or below what is in sight. */
  get isTall() {
    const [, { before, size, after, sight }] = this.scroller.ways()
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
  /** How far it can be moved, across and down. */
  protected ranges(
    ways = this.scroller.ways(),
    size = this.size,
  ): [Range, Range] {
    const [across, down] = ways
    const [first, last] = this.written()
    const middle = (x: number) => placed(x, size, across) - across.sight / 2
    return [
      rangeOf(across, size, [middle(first), middle(last)]),
      rangeOf(down, size),
    ]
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
    const { is, slip } = this.scroller.find()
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
      this.at = is
      return
    }
    this.at = along(this.at)
    if (!glides) return
    glides.to = along(glides.to)
    glides.is = glides.is.map((is, i) => (ms) => is(ms) + slip[i])
  }

  private show() {
    const { scroller, stand, size } = this
    const ways = scroller.ways()
    // All of the step back is for whoever has it as large as usual.
    const least = leastOf(ways)
    stand.length = between((size - least) / (1 - least), 0, 1)
    this.seen = scroller.show(this.at, size, stand.scale, this.ranges(ways))
    this.onShow()
  }
  protected wake = () => {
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
