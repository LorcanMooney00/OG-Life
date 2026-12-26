import type { Point } from '../geometry'

/** How far flakes sink in a second, and how much further when they are stirred. */
const SINK = [5, 13]
/** The same for how they go to and fro. */
const DRIFT = [0.42, 2.6]
/** How far the shelf has to go to stir them up, in pixels, and how long it takes
 * for them to calm down. */
const SHAKE = 300
const CALM = 1500
/** Nobody saw what came between two pictures that are further apart than this. */
const AWAY = 250
/** Further than anything goes from one picture to the next. */
const ELSEWHERE = 400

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

  /** Goes on up to this moment. The snow is stirred up if its place has moved. */
  step(now: number, place = this.place) {
    const gone = now - this.last
    const ms = gone > AWAY ? 0 : Math.max(0, gone)
    const moved = Math.hypot(...place.map((n, i) => n - this.place[i]))
    this.last = now
    this.place = place
    if (this.isStill || !ms) return
    const s = ms / 1000
    this.stirred *= Math.exp(-ms / CALM)
    if (moved < ELSEWHERE)
      this.stirred += (1 - this.stirred) * (1 - Math.exp(-moved / SHAKE))
    this.time += s
    this.fallen += s * (SINK[0] + SINK[1] * this.stirred)
    this.drifted += s * (DRIFT[0] + DRIFT[1] * this.stirred)
  }

  /** How far the snow has sunk and drifted, and how stirred up it is, to 1. */
  get snow(): Point {
    return [this.fallen, this.drifted, this.stirred]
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
