import { animateBooks } from '../../lib/bookAnimation'
import { followTo, swingTo, WALKS_ON, walkTo } from './gliding'
import { grownAt, LARGEST, leastOf, type Way } from './hanging'
import { isAway, Moving } from './moving'
import { between, both, reachFrom, restOf, type Point } from './rest'

/** The wall ends sooner around a board that gets smaller. A finger that goes on from there
 * never has to come back by more than this first. */
const PAST = 100

/**
 * Moves the board on its wall, and makes it larger and smaller. Hands, wheels and keys all
 * come through here, for what is drawn under the writing to go along in the same picture.
 */
export class Mover extends Moving {
  /** Where it is at its usual size with that spot of the room in front of the reader. */
  front = (spot: Point) => spot

  /** Takes hold of it wherever it is, with one finger or two. */
  hold(isPinched = false) {
    this.find()
    this.glides = undefined
    this.isHeld = true
    this.isPinched = isPinched
    if (isPinched) {
      this.stand.stay()
      this.take()
    }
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
    const ways = this.scroller.ways()
    this.stepIn(ways)
    const around = this.scroller.inView(spot)
    this.grow(this.sized(this.size, by, ways), around, ways)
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
    this.stepIn(this.scroller.ways())
    this.glides = walkTo(this.at, to, [this.size, size])
    this.wake()
  }
  /** Walks up to that spot of the screen until it is as large as usual there. */
  come(spot: Point) {
    if (isAway(this.view)) return
    this.find()
    const ways = this.scroller.ways()
    this.stepIn(ways)
    const at = this.scroller.inView(spot)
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
    const ranges = this.ranges(this.scroller.ways(), goal)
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
    const ways = this.scroller.ways()
    this.stepIn(ways)
    const { at, size: was, glides } = this
    // More of the same goes on from how large it would have got, but what is done at once
    // from how large it is seen.
    const size = this.sized((slowly && glides?.size) || was, by, ways)
    this.glides = this.pushed = undefined
    // Two fingers on a trackpad also push it, by turns. Nobody steps back from that.
    this.isPinched = !slowly
    const grown = grownAt(at, size / was, this.scroller.inView(spot), ways)
    const ranges = this.ranges(ways, size)
    const to = both((i) => between(grown[i], ...ranges[i].wall))
    if (slowly && animateBooks())
      this.glides = walkTo(at, to, [was, size], slowly)
    else [this.at, this.size] = [to, size]
    this.wake()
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
    // Or a small board that nobody steps back from would never come to rest.
    this.stand.rest()
    if (scale === 1) return
    this.take()
    const middle = both((i) => ways[i].sight / 2)
    this.grow(this.size * scale, middle, ways)
    this.had = { at: this.at, size: this.size }
  }
}
