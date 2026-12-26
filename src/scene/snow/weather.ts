import type { Point } from '../geometry'
import { clamp, smooth } from '../easing'

/** How far flakes sink in a second, and how much further when they are stirred, or
 * when the last of them come down. */
const SINK = { calm: 5, stirred: 13, last: 5 }
/** How they go to and fro in that time, and how much more when they are stirred. */
const DRIFT = [0.42, 2.6]
/** How far the shelf has to go to stir them up, in pixels, and how long it takes
 * for them to calm down. */
const SHAKE = 300
const CALM = 1500
/** Nobody saw what came between two pictures that are further apart than this. */
const AWAY = 250
/** Further than anything goes from one picture to the next. */
const ELSEWHERE = 400
/** How long nobody has touched anything when the snow begins to settle, and how
 * long that takes. The last flakes and the fire come to rest from `FADE` on. */
const QUIET = 180_000
const SETTLED = 13_000
const FADE = 6000
/** Before or after any snow that ever falls. */
const NEVER = 1e9

/** The snow in the globe, which falls while somebody looks at it, and its fire.
 * This says how far they are by now, and all that is seen follows from it. */
export class Weather {
  /** With reduced motion nothing ever moves. */
  isStill = false
  private time = 0
  private fallen = 0
  private drifted = 0
  private stirred = 0
  private last = -Infinity
  private place: Point = [0, 0, 0]
  /** When somebody was last there, and for how long the snow has been settling. */
  private touched = NEVER
  private settling = 0
  /** Between these no more flakes set off, by how far the snow had fallen. */
  private gap: [from: number, to: number] = [-NEVER, -NEVER]
  /** How much there is still going on, from 0 to 1. */
  private going = 1

  /** Goes on up to this moment. The snow is stirred up if its place has moved. */
  step(now: number, place = this.place) {
    const gone = now - this.last
    const ms = gone > AWAY ? 0 : Math.max(0, gone)
    const moved = Math.hypot(...place.map((n, i) => n - this.place[i]))
    this.last = now
    this.place = place
    if (moved || this.touched === NEVER) this.touch(now)
    if (this.isStill || !ms) return
    const s = ms / 1000
    this.stirred *= Math.exp(-ms / CALM)
    if (moved < ELSEWHERE)
      this.stirred += (1 - this.stirred) * (1 - Math.exp(-moved / SHAKE))
    this.settle(now - this.touched, ms)
    const { calm, stirred, last } = SINK
    const lately = this.settling ? last : 0
    this.time += s * this.going
    this.fallen += s * (calm + stirred * this.stirred + lately)
    this.drifted += s * (DRIFT[0] + DRIFT[1] * this.stirred)
  }

  private settle(quiet: number, ms: number) {
    if (quiet < QUIET) {
      this.going += (1 - this.going) * (1 - Math.exp(-ms / 400))
      return
    }
    if (!this.settling) this.gap = [this.fallen, NEVER]
    this.settling += ms
    const end = (this.settling - FADE) / (SETTLED - FADE)
    this.going = Math.min(this.going, 1 - smooth(clamp(end)))
  }

  /** Somebody is there, so it begins to snow again. */
  touch(now: number) {
    this.touched = now
    if (!this.settling) return
    // What had sunk by then sets off from above, one flake after the other.
    this.gap = [this.isSettled ? -NEVER : this.gap[0], this.fallen]
    this.settling = 0
  }

  /** Nothing moves any more until somebody is there. */
  get isSettled() {
    return this.settling >= SETTLED
  }

  /** Whether it takes more pictures than usual to look smooth. */
  get isLively() {
    return this.stirred > 0.12
  }

  /** How far the snow has sunk and drifted, and how stirred up it is, to 1. */
  get snow(): Point {
    return [this.fallen, this.drifted, this.stirred]
  }

  /** The flakes that set off between the first two of these are missing, and the
   * last is how clearly all others can be seen. */
  get rest(): Point {
    return [...this.gap, this.going]
  }

  /** How far the fire has died down, from 0 to 1: the light it throws, and the
   * flames, which are quicker. The waves never meet in the same way again. */
  get fire(): [light: number, flames: number] {
    const wave = (often: number, from = 0) =>
      Math.sin((this.time * often + from) * 2 * Math.PI)
    const slow = 0.5 * wave(0.31) + 0.5 * wave(0.83, 0.3)
    const quick = 0.6 * wave(1.93, 0.6) + 0.4 * wave(3.17, 0.1)
    // At times it burns more quietly than at others.
    const lively = 0.55 + 0.45 * wave(0.137, 0.2)
    return [
      0.5 + 0.35 * slow + 0.15 * lively * quick,
      0.5 + 0.2 * slow + 0.3 * lively * quick,
    ]
  }
}
