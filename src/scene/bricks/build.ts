import { clamp, mix } from '../easing'
import { Mesh, place, type Matrix, type Point } from '../geometry'
import { BRICK } from '../kinds'
import type { Item, Picture } from '../item'
import type { Renderer } from '../renderer'
import type { Design } from './designs'
import { lay, type Brick } from './pieces'

/** How long a brick is on its way, and the most a whole build may take. */
const FLIGHT = 640
const LONGEST = 2600
/** From one brick to the next. */
const NEXT = 45
/** How far above its place and before it a brick sets out, and where it stops
 * to be pressed on. */
const HIGH = 7
const AHEAD = 8
const PRESS = 0.7
/** How clearly what is earned already shows, before it is built. */
const EARNED = 0.4
/** It lights up this often when someone comes to look, and how long for. */
const GLOWS = 2
const GLOW = 1100

const smooth = (t: number) => t * t * (3 - 2 * t)

/**
 * One thing made of bricks. They are all in one shape, in the order they are
 * laid: the first `laid` stand, the next may be on their way. The ones that are
 * earned show through, and for the rest there is only the empty board.
 */
export class Build {
  at: Point = [0, 0, 0]
  /** How far it is turned towards the reader, in degrees. */
  tilt = 0
  /** How much of it stands, and how much there are bricks for, from 0 to 1. */
  private share = [1, 1]
  private laid = 0
  private earned = 0
  private goal = 0
  private first = 0
  private glowing = 0
  private elapsed = 0
  private bricks: Brick[] = []
  private design: Design = { kind: '', make: () => [] }
  private renderer: Renderer
  private name: string
  /** Where the corners of each brick begin. */
  private starts: number[] = []

  constructor(renderer: Renderer, name: string) {
    this.renderer = renderer
    this.name = 'bricks ' + name
  }

  /** What it is built with, which is made again only for another `kind`. */
  change(design: Design) {
    if (design.kind === this.design.kind) return
    this.design = design
    this.starts = []
  }

  /** Makes its shape, which takes a moment, and says whether it had to. */
  prepare() {
    if (this.starts.length) return false
    this.bricks = this.design.make()
    const mesh = new Mesh()
    for (const brick of this.bricks) {
      this.starts.push(mesh.corners.length)
      lay(mesh, brick)
    }
    this.starts.push(mesh.corners.length)
    this.renderer.solid(this.name, mesh)
    this.settle()
    return true
  }

  /** How far up there is anything to see, from 0 to 1. */
  get top() {
    return this.moving ? 1 : this.share[1]
  }
  get moving() {
    return this.goal > this.laid
  }
  private get next() {
    return Math.min(NEXT, LONGEST / (this.goal - this.first))
  }

  /** Lets all that is earned come down. */
  grow() {
    if (this.moving) return
    this.prepare()
    this.share[0] = this.share[1]
    this.first = this.laid
    this.goal = this.earned
    this.elapsed = this.glowing = 0
  }

  /** Both from 0 to 1. Bricks on their way to their place go on. */
  stand(laid: number, earned = laid) {
    this.share = [laid, earned]
    this.settle()
  }

  private settle() {
    const [laid, earned] = this.share.map((n) =>
      Math.round(n * this.bricks.length),
    )
    const goesOn = this.moving && laid > this.laid
    this.earned = earned
    this.goal = laid
    if (!goesOn) this.laid = laid
  }

  /** Shows what is earned, for whoever has just come to look. */
  glow() {
    this.glowing = this.share[1] > this.share[0] ? GLOW * GLOWS : 0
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
    this.prepare()
    const solid = this.renderer.saved(this.name)
    const shift = [model[12], model[13], model[14]]
    const spot = this.at.map((n, i) => n + shift[i]) as Point
    const part = (a: number, b: number) => ({
      ...solid,
      from: this.starts[a],
      count: this.starts[b] - this.starts[a],
    })
    const look = { model: place(spot, unit, 0, this.tilt), kind: BRICK, art }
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
    const wave = Math.sin((Math.PI * this.glowing) / GLOW) ** 2
    if (this.goal < this.earned)
      items.push({
        ...{ ...look, casts: false, shelter: 1 },
        solid: part(this.goal, this.earned),
        faint: mix(EARNED, 1, wave * 0.8),
      })
    return items
  }

  /** It comes in turning, slows as it finds its place, and is pressed on. */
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
      HIGH * (1 - k),
      AHEAD * (1 - k) + PRESS * (k - press),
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
