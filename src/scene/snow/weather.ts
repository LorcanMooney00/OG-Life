/** How far flakes sink in a second, and how much further when they are stirred. */
const SINK = [5.5, 20]
/** The same for how they drift to and fro. */
const DRIFT = [0.4, 2.4]
/** How far the shelf has to go to stir them up, in pixels, and how long it takes
 * for them to calm down. */
const SHAKE = 260
const CALM = 1700
/** How much brighter and darker the fire gets. */
export const FLICKER = 0.06

/** The snow in the globe, which falls while somebody looks at it, and the fire.
 * It says where everything is by now, and nothing has to be made anew for it. */
export class Weather {
  /** With reduced motion nothing ever moves. */
  isStill = false
  private fallen = 0
  private drifted = 0
  private stirred = 0
  private time = 0

  /** Goes on by this long, in which the shelf has moved this far. */
  step(ms: number, moved = 0) {
    if (this.isStill) return
    const s = ms / 1000
    this.stirred *= Math.exp(-ms / CALM)
    this.stirred += (1 - this.stirred) * (1 - Math.exp(-moved / SHAKE))
    this.fallen += s * (SINK[0] + SINK[1] * this.stirred)
    this.drifted += s * (DRIFT[0] + DRIFT[1] * this.stirred)
    this.time += s
  }

  /** What `drift` reads. */
  get snow() {
    return [this.fallen, this.drifted, this.stirred, 1]
  }

  /** How bright the fire is, from -1 to 1. Never the same twice in a row. */
  get fire() {
    const wave = (often: number, from: number) =>
      Math.sin((this.time * often + from) * 2 * Math.PI)
    return 0.5 * wave(0.71, 0) + 0.3 * wave(1.63, 0.3) + 0.2 * wave(2.87, 0.7)
  }
}
