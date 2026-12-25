import { clamp, mix } from '../easing'
import { Mesh, place, type Matrix, type Point } from '../geometry'
import type { Item, Picture, Renderer } from '../renderer'
import { BRICK } from '../shaders'
import { lay, type Brick } from './pieces'

/** How long a brick is on its way, and the most a whole build may take. */
const FLIGHT = 640
const LONGEST = 2600
/** From one brick to the next. */
const NEXT = 45
/** How far above its place a brick sets out, and where it stops to be pressed on. */
const HIGH = 9
const PRESS = 0.5
/** How clearly what is still to come shows, and what is earned already. */
const FAINT = 0.15
const EARNED = 0.42
/** What is earned lights up this often as the shelf arrives, and how long for. */
const GLOWS = 2
const GLOW = 1100

const smooth = (t: number) => t * t * (3 - 2 * t)

/**
 * One thing made of bricks. They are all in one shape, in the order they are
 * laid: the first `laid` stand, the next may be on their way. After them come
 * the ones that are earned, in their own colours, and the rest is faint.
 */
export class Build {
  at: Point = [0, 0, 0]
  laid: number
  /** How many there are bricks for. */
  earned: number
  private glowing = 0
  private goal: number
  private elapsed = 0
  private bricks: Brick[]
  private renderer: Renderer
  private name: string
  /** Where the corners of each brick begin. */
  private starts: number[] = []

  constructor(renderer: Renderer, name: string, bricks: Brick[]) {
    this.renderer = renderer
    this.name = 'bricks ' + name
    this.bricks = bricks
    this.laid = this.goal = this.earned = bricks.length
    const mesh = new Mesh()
    for (const brick of bricks) {
      this.starts.push(mesh.corners.length)
      lay(mesh, brick)
    }
    this.starts.push(mesh.corners.length)
    renderer.solid(this.name, mesh)
  }

  get count() {
    return this.bricks.length
  }
  get moving() {
    return this.goal > this.laid
  }
  private first = 0
  private get next() {
    return Math.min(NEXT, LONGEST / (this.goal - this.first))
  }

  /** Lets all that is earned come down. */
  grow() {
    if (this.moving) return
    this.first = this.laid
    this.goal = this.earned
    this.elapsed = this.glowing = 0
  }

  stand(laid: number, earned = laid) {
    this.laid = this.goal = laid
    this.earned = earned
  }

  /** Shows what is earned, for whoever has just come to look. */
  glow() {
    this.glowing = this.earned > this.laid ? GLOW * GLOWS : 0
  }

  /** Whether there is more to come. */
  step(ms: number) {
    this.glowing = Math.max(0, this.glowing - ms)
    if (!this.moving) return this.glowing > 0
    this.elapsed += ms
    const landed = Math.floor((this.elapsed - FLIGHT) / this.next) + 1
    this.laid = Math.max(
      this.laid,
      Math.min(this.goal, this.first + Math.max(0, landed)),
    )
    return this.moving
  }

  items(model: Matrix, unit: number, art: Picture): Item[] {
    const solid = this.renderer.saved(this.name)
    const shift = [model[12], model[13], model[14]]
    const spot = this.at.map((n, i) => n + shift[i]) as Point
    const part = (a: number, b: number) => ({
      ...solid,
      from: this.starts[a],
      count: this.starts[b] - this.starts[a],
    })
    const look = { model: place(spot, unit), kind: BRICK, art }
    const items: Item[] = [{ ...look, solid: part(0, this.laid) }]
    for (let i = this.laid; i < this.goal; i++) {
      const t = (this.elapsed - (i - this.first) * this.next) / FLIGHT
      if (t <= 0) break
      items.push({
        ...look,
        solid: part(i, i + 1),
        model: this.falling(i, clamp(t), spot, unit),
      })
    }
    const faint = { ...look, casts: false, shelter: 1 }
    const wave = Math.sin((Math.PI * this.glowing) / GLOW) ** 2
    if (this.laid < this.earned)
      items.push({
        ...faint,
        solid: part(this.laid, this.earned),
        faint: mix(EARNED, 1, wave * 0.8),
      })
    if (this.earned < this.count)
      items.push({
        ...faint,
        solid: part(this.earned, this.count),
        art: undefined,
        colour: '#e6d6bd',
        faint: FAINT,
      })
    return items
  }

  /** It comes down turning, slows as it finds its place, and is pressed on. */
  private falling(i: number, t: number, spot: Point, unit: number): Matrix {
    const { at } = this.bricks[i]
    const home: Point = [at[12], at[13], at[14]]
    const k = 1 - (1 - clamp(t / 0.72)) ** 2.4
    const press = smooth(clamp((t - 0.72) / 0.28))
    // Each one has its own way of falling.
    const own = Math.sin(i * 12.9898)
    const spin = own * 130 * (1 - k)
    const scale = 0.5 + 0.5 * k
    const turned = place([0, 0, 0], scale, spin, spin)
    const off = [
      own * 2.6 * (1 - k),
      HIGH * (1 - k) + PRESS * (k - press),
      Math.cos(i * 7.3) * (1 - k),
    ]
    // It turns about its own middle, though the shape has it in its place.
    const move = home.map((n, axis) => {
      const middle =
        turned[axis] * home[0] +
        turned[4 + axis] * home[1] +
        turned[8 + axis] * home[2]
      return spot[axis] + (n + off[axis] - middle) * unit
    }) as Point
    return place(move, scale * unit, spin, spin)
  }
}
