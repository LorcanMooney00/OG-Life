import { animateBooks } from '../bookAnimation'
import { followTo, grownAt, swingTo, WALKS_ON, walkTo } from './gliding'
import { Moving, type Hangs } from './moving'
import { goneAcross } from './across'
import { seesBoth } from './overall'
import { between, both, reachFrom, restOf, type Point } from './rest'

/** As large as anything gets. */
export const LARGEST = 2
/** The wall ends sooner around something that gets smaller. A finger that goes on from
 * there never has to come back by more than this first. */
const PAST = 100

/** Fingers that only tremble, or let go a little, don't mean to be any closer. */
const CLOSER = Math.log(1.2)

/**
 * Moves something that hangs on a wall, and makes it larger and smaller. Hands, wheels and
 * keys all come through here, for all that is drawn of it to go along in the same picture.
 */
export abstract class Mover<Way extends Hangs = Hangs> extends Moving<Way> {
  /** Where somebody who looked straight at it would have what is at that spot of the screen. */
  protected abstract straight(spot: Point): Point
  /** Whether that spot is on the other wall, and goes to what hangs there. */
  protected abstract isOther(spot: Point): boolean
  protected abstract goAcross(): void

  /** How much closer the hand has gone since it was furthest away, and whether it has gone to
   * the other wall with that. */
  private closer = 0
  private isGone = false

  /** Takes hold of it wherever it is, with one finger or two. */
  hold(isPinched = false) {
    this.find()
    this.glides = undefined
    this.isHeld = true
    this.isPinched = isPinched
    this.closer = 0
    this.isGone = false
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
    if (this.isAway) return
    // The fingers were there before the reader had come to it.
    if (!this.isHeld) this.hold(true)
    const ways = this.stage.ways()
    this.stepIn(ways)
    if (this.isAcross(by, spot, ways)) return
    const size = this.sized(this.size, by, ways)
    this.at = this.grown(size, spot, ways)
    this.size = size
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
    if (!animateBooks() || this.isAway) {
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
    if (!animateBooks() || this.isAway) {
      this.at = to
      this.size = size
      return this.halt()
    }
    this.stepIn(this.stage.ways())
    this.glides = walkTo(this.at, to, [this.size, size])
    this.wake()
  }
  /** Moves it on by so much with a wheel or a key, as far as there is any more of it. It
   * is almost there after three times as long as `slowly`, in milliseconds. */
  push(way: Point, slowly: number) {
    if (this.isHeld || this.isAway || !way.some(Boolean)) return
    this.find()
    const { at, size, goal } = this
    // Whoever walks up to it gets there, and as close as they were going to.
    const isWalk = goal !== size
    // More of the same goes on from where that would have ended.
    const from = ((this.pushed || isWalk) && this.glides?.to) || at
    const ranges = this.ranges(this.stage.ways(), goal)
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
    if (this.isHeld || this.isAway) return
    this.find()
    const ways = this.stage.ways()
    this.stepIn(ways)
    if (this.isAcross(by, spot, ways, !!slowly)) return
    const { at, size: was, glides } = this
    // More of the same goes on from how large it would have got, but what is done at once
    // from how large it is seen.
    const size = this.sized((slowly && glides?.size) || was, by, ways)
    this.glides = this.pushed = undefined
    // Two fingers on a trackpad also push it, by turns. Nobody steps back from that.
    this.isPinched = !slowly
    const grown = this.grown(size, spot, ways)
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
    const least = Math.min(size, this.leastOf(ways))
    // As many steps back as there were forth end at the usual size, to the last digit.
    if (Math.abs(to - 1) < 1e-6) return 1
    return between(to, least, Math.max(size, LARGEST))
  }
  /** Whoever sees both walls and wants to be closer to what is on the other one goes there,
   * once. One click of a wheel is enough for that, but fingers have to mean it. */
  private isAcross(by: number, spot: Point, ways: [Way, Way], isClick = false) {
    // What a trackpad still does after that never gets here.
    if (!this.isHeld) this.isGone = false
    if (by <= 1) {
      this.closer = 0
      return false
    }
    const part = this.partOf(ways, this.size)
    if (!seesBoth({ part, look: [0, 0] }) || this.isMiddle(spot, ways))
      return false
    if (this.isGone) return true
    if (!this.isOther(spot)) return false
    this.closer += Math.log(by)
    if (!isClick && this.closer < CLOSER) return true
    this.isGone = true
    this.goAcross()
    // On a phone the fingers are only told of there once they are put down again.
    if (!this.isHeld) goneAcross()
    return true
  }
  /** Keys mean no spot, but whatever is there. */
  private isMiddle(spot: Point, ways: [Way, Way]) {
    const around = this.stage.inView(spot)
    return around.every((n, i) => Math.abs(n - ways[i].sight / 2) < 1)
  }
  /** Where it is once it is that large, with what is at that spot of the screen still there.
   * Whoever goes back into the room ends up in the middle, wherever they were before. And
   * whoever comes closer from there gets to what is under their hand. */
  private grown(size: number, spot: Point, ways: [Way, Way]): Point {
    const { at, size: was, stage } = this
    const around = stage.inView(spot)
    const [had, gets] = [was, size].map((size) => this.partOf(ways, size))
    if (!had && !gets) return grownAt(at, size / was, around, ways)
    const isSpot = had && !this.isMiddle(spot, ways)
    const under = isSpot ? stage.inView(this.straight(spot)) : around
    const to = grownAt(at, size / was, under, ways)
    if (gets < had)
      return both((i) => to[i] + (under[i] - around[i]) * (1 - gets / had))
    const left = had < 1 ? (1 - gets) / (1 - had) : 1
    const centre = this.centreOf(ways, size)
    return both((i) => centre[i] + (to[i] - centre[i]) * left)
  }
  private grow(size: number, around: Point, ways: [Way, Way]) {
    this.at = grownAt(this.at, size / this.size, around, ways)
    this.size = size
  }
  /** Whoever has stepped back from it stays there, and has it that much smaller now. So
   * nothing moves. */
  protected stepIn(ways: [Way, Way]) {
    const { scale } = this
    // Or a small one that nobody steps back from would never come to rest.
    this.stand.rest()
    if (scale === 1) return
    this.take()
    const middle = both((i) => ways[i].sight / 2)
    this.grow(this.size * scale, middle, ways)
    this.had = { at: this.at, size: this.size }
  }
}
