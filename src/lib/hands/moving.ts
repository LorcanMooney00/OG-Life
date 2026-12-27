import { animateBooks } from '../bookAnimation'
import { reached, type Gliding } from './gliding'
import { between, both, type Point, type Range, type Span } from './rest'
import { StepBack } from './stepBack'

/** Past its end the wall gives so much at the most, and less and less on the way. */
const GIVES = 46
const STIFF = 3
/** Nobody can tell this from standing still, nor this much from being as large. */
const STILL = 4
const SAME = 0.01
/** As large as before, but for how numbers are rounded. */
const ALIKE = 1e-6
/** Without any movement for so long, a wheel or a key has done its work. */
const QUIET = 140

/** How it hangs in the view, across or down: from where in there it grows, and how much of
 * it the view shows. */
export type Hangs = { from: number; sight: number }

/** Shows it where it is, and says what the layout of the page has to do with that. */
export type Stage<Way extends Hangs = Hangs> = {
  /** How large it is shown. */
  zoom: number
  ways: () => [across: Way, down: Way]
  /** Where a spot of the screen is in the view. */
  inView: (spot: Point) => Point
  /** Where it is, and how far someone else has moved it there. */
  find: () => { is: Point; slip: Point }
  enlarge: (size: number) => void
  /** It may be `seen` a little further on than it goes, and so much smaller for whoever
   * has stepped back. */
  show: (at: Point, seen: Point, size: number, scale: number) => void
}

/**
 * What is moved by hand, from one picture to the next until it has come to rest: where it
 * is, how large, and how far the reader has stepped back from it on the way. What there is
 * to do with it is in `Mover`. The whiteboard is one of those, and the bookcase.
 */
export abstract class Moving<Way extends Hangs = Hangs> {
  /** Where it is, to less than a pixel, and past the end if it is held there. */
  at: Point = [0, 0]
  /** Where that is on the screen, as the wall gives less and less past its end. */
  seen: Point = [0, 0]
  /** Told of each picture in which it was moved. */
  onShow = () => {}
  /** Told when it has come to rest, and when it is laid out anew at rest. */
  onRest = () => {}
  protected stage: Stage<Way>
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
  protected shown: Point = [0, 0]
  /** The same without what was past the end, and how large it was. */
  protected had: { at: Point; size: number }
  /** The same for somebody who had gone back into the room: how small it can get there, and
   * how far beside the middle it was. */
  private back?: { size: number; least: number; beside: Point }
  private frame = 0
  private last = 0
  private quiet = 0

  constructor(stage: Stage<Way>, size = 1) {
    this.stage = stage
    this.size = size
    stage.enlarge(size)
    this.had = { at: [0, 0], size }
  }

  /** Whether something else moves it right now, and no hand does. */
  protected abstract get isAway(): boolean
  /** How far it can be moved, across and down, when it is that large. */
  protected abstract wallOf(ways: [Way, Way], size: number): [Range, Range]
  /** How small the reader can make it. */
  protected abstract leastOf(ways: [Way, Way]): number
  /** How much of the whole room they see who have it that small, see `Overall`. */
  protected abstract partOf(ways: [Way, Way], size: number): number
  /** Where it is when all of it is in the middle, and that large. */
  protected abstract centreOf(ways: [Way, Way], size: number): Point
  /** Told how far it can be moved by now, with each picture. */
  protected ends?(ranges: [Range, Range]): void

  /** How many times as large as usual the reader has it there. It stays like that. */
  get zoom() {
    return this.stage.zoom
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
  /** Whether there may be more of it above or below what is in sight. */
  get isTall() {
    return true
  }
  /** How large it is once it has got to where it goes by itself. */
  get goal() {
    return this.glides?.size ?? this.size
  }
  /** How far it can be moved, across and down. That ends sooner once lines are ticked off,
   * but never sooner than where it is, or the next touch would take it back from there. */
  protected ranges(
    ways: [Way, Way] = this.stage.ways(),
    size = this.size,
  ): [Range, Range] {
    const { had } = this
    const all = this.wallOf(ways, size)
    const then = size === had.size ? all : this.wallOf(ways, had.size)
    return both((i) => {
      const [first, last] = all[i].wall
      const [least, most] = then[i].wall
      const past = (n: number) => (Math.max(0, n) * size) / had.size
      const wall: Span = [
        first - past(least - had.at[i]),
        last + past(had.at[i] - most),
      ]
      return { ...all[i], wall }
    })
  }

  /** It stands still where it is, and nobody has stepped back from it. */
  halt() {
    this.find()
    this.leave()
    this.settle()
  }
  /** Nothing here moves it any more. */
  protected leave() {
    this.pushed = this.glides = undefined
    this.drop(this.frame)
    this.frame = this.last = 0
    this.isHeld = this.isPinched = false
  }
  /** Between two dots of the screen the writing would be blurred. */
  private settle() {
    this.goBackAsFar()
    const ranges = this.ranges()
    this.isPinched = false
    this.stand.rest()
    this.at = both((i) => Math.round(between(this.at[i], ...ranges[i].wall)))
    this.show()
    this.shown = this.at
    this.onRest()
  }
  stop() {
    this.drop(this.frame)
  }
  /** Once a phone is turned, or the board has got wider, the room begins at another size.
   * Whoever had gone back into it is as far back as before. Says whether that takes any
   * change. */
  private goBackAsFar() {
    const { back, stage, size } = this
    if (!back || Math.abs(size / back.size - 1) > ALIKE) return false
    const ways = stage.ways()
    const least = this.leastOf(ways)
    if (least === back.least) return false
    this.size = (size * least) / back.least
    const centre = this.centreOf(ways, this.size)
    this.at = both((i) => centre[i] + back.beside[i])
    this.shown = this.seen = this.at
    this.had = { at: this.at, size: this.size }
    this.back = { size: this.size, least, beside: back.beside }
    stage.enlarge(this.size)
    return true
  }
  /** Tells where it is by now, as when it has been laid out anew. */
  tell() {
    this.find()
    if (!this.isMoving && !this.isAway && this.goBackAsFar()) return this.halt()
    this.onShow()
    if (!this.isMoving) this.onRest()
  }

  /** Someone else may have moved it, as when something comes or grows on it. */
  find() {
    const { is, slip } = this.stage.find()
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
    this.had.at = along(this.had.at)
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
    const { stage, stand, size } = this
    const ways = stage.ways()
    // All of the step back is for whoever has it as large as usual.
    const least = this.leastOf(ways)
    stand.length = between((size - least) / (1 - least), 0, 1)
    const ranges = this.ranges(ways)
    const at = both((i) => between(this.at[i], ...ranges[i].wall))
    this.seen = both((i) => {
      const past = this.at[i] - at[i]
      return at[i] + past / (STIFF + Math.abs(past) / GIVES)
    })
    this.had = { at, size }
    this.back = undefined
    if (this.partOf(ways, size)) {
      const centre = this.centreOf(ways, size)
      this.back = { size, least, beside: both((i) => at[i] - centre[i]) }
    }
    stage.show(at, this.seen, size, stand.scale)
    this.ends?.(ranges)
    this.onShow()
  }

  /** Has that done with the next picture, or not any more. */
  protected ask(step: FrameRequestCallback) {
    return requestAnimationFrame(step)
  }
  protected drop(frame: number) {
    cancelAnimationFrame(frame)
  }
  protected wake = () => {
    if (!this.frame) this.frame = this.ask(this.step)
  }
  /** Has it as it is seen, also past the end, and the wall goes on up to there. */
  protected take() {
    this.at = both((i) => this.seen[i] + this.at[i] - this.shown[i])
    this.shown = this.seen
    this.had = { at: this.at, size: this.size }
  }
  private step = (now: number) => {
    this.frame = 0
    if (this.isAway) return void this.halt()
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
