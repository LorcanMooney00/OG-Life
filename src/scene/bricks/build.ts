import { clamp } from '../easing'
import { Mesh, place, type Matrix, type Point } from '../geometry'
import type { Item, Picture, Renderer } from '../renderer'
import { BRICK } from '../shaders'
import { lay, type Brick } from './pieces'

/** How long a brick is on its way, and the most a whole build may take. */
const FLIGHT = 640
const LONGEST = 2600
/** From one brick to the next. */
const NEXT = 45
/** How high it flies, and how far above its place it stops to be pressed on. */
const BOW = 3.5
const PRESS = 0.5
/** How clearly what is still to come shows. */
const FAINT = 0.15

const smooth = (t: number) => t * t * (3 - 2 * t)

/**
 * One thing made of bricks. They are all in one shape, in the order they are
 * laid: the first `laid` stand, the next may be flying, and the rest is faint.
 */
export class Build {
  at: Point = [0, 0, 0]
  /** Whether what is still to come shows. A tower that is used up is gone. */
  outlined = true
  laid: number
  private goal: number
  private elapsed = 0
  private bricks: Brick[]
  private renderer: Renderer
  private name: string
  /** Where the corners of each brick begin. */
  private starts: number[] = []

  constructor(renderer: Renderer, name: string, bricks: Brick[], laid: number) {
    this.renderer = renderer
    this.name = 'bricks ' + name
    this.bricks = bricks
    this.laid = this.goal = laid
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
  /** How many have set off since it was asked for, as a part of them all. */
  get used() {
    const all = this.goal - this.first
    return all ? clamp((this.elapsed / this.next + 1) / all) : 1
  }
  private first = 0
  private get next() {
    return Math.min(NEXT, LONGEST / (this.goal - this.first))
  }

  /** Lets the next ones fly in, up to this many in all. */
  grow(goal: number) {
    this.first = this.laid
    this.goal = goal
    this.elapsed = 0
  }

  stand(laid: number) {
    this.laid = this.goal = laid
  }

  step(ms: number) {
    if (!this.moving) return
    this.elapsed += ms
    const landed = Math.floor((this.elapsed - FLIGHT) / this.next) + 1
    this.laid = Math.max(
      this.laid,
      Math.min(this.goal, this.first + Math.max(0, landed)),
    )
  }

  /** `from` is the tower they fly from, in the same units as the bricks. */
  items(model: Matrix, unit: number, art: Picture, from: Point): Item[] {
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
        model: this.flying(i, clamp(t), spot, unit, from),
      })
    }
    if (this.outlined && this.laid < this.count)
      items.push({
        ...look,
        solid: part(this.laid, this.count),
        art: undefined,
        colour: '#e6d6bd',
        faint: FAINT,
        casts: false,
        shelter: 1,
      })
    return items
  }

  private flying(
    i: number,
    t: number,
    spot: Point,
    unit: number,
    from: Point,
  ): Matrix {
    const { at } = this.bricks[i]
    const home: Point = [at[12], at[13], at[14]]
    const k = smooth(clamp(t / 0.8))
    const press = smooth(clamp((t - 0.8) / 0.2))
    // Each one turns its own way.
    const spin = Math.sin(i * 12.9898) * 150 * (1 - k)
    const scale = 0.45 + 0.55 * k
    const turned = place([0, 0, 0], scale, spin, spin)
    const up = Math.sin(Math.PI * k) * BOW + PRESS * (k - press)
    // It turns about its own middle, though the shape has it in its place.
    const move = home.map((n, axis) => {
      const now = from[axis] + (n - from[axis]) * k + (axis === 1 ? up : 0)
      const own =
        turned[axis] * home[0] +
        turned[4 + axis] * home[1] +
        turned[8 + axis] * home[2]
      return spot[axis] + (now - own) * unit
    }) as Point
    return place(move, scale * unit, spin, spin)
  }
}
