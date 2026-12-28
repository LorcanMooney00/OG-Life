import type { Mesh, Point } from '../geometry'
import type { Frame } from '../stage'
import type { Renderer } from '../renderer'
import { endsOf } from './ends'
import { facing, type Side } from './fold'
import type { Plan } from './plan'

/**
 * What there is of a surface past the end of one of the walls that is not the corner. Only
 * whoever has the board or the shelf very small sees any of that, and mostly in a low
 * window. So it isn't made before, and the rest of the room is the same with it and without
 * it.
 */
export class Further {
  private renderer: Renderer
  private name: string
  private side: Side
  /** Makes all of the surface from one place across the room to another. */
  private make: (plan: Plan, from: number, to: number) => Mesh
  private plan?: Plan
  /** How far there is any by now, in steps as long as the wall goes on beside the board. */
  private made = 0

  constructor(
    renderer: Renderer,
    name: string,
    side: Side,
    make: Further['make'],
  ) {
    this.renderer = renderer
    this.name = `${name} further ${side}`
    this.side = side
    this.make = make
  }

  /** The name of what is in sight of it, with all of the room moved like that. */
  inSight(plan: Plan, frame: Frame, shift: Point) {
    const { side } = this
    if (plan !== this.plan) this.made = 0
    this.plan = plan
    const [left, right] = endsOf(plan)
    const sees = edgeOf(plan, side, frame, shift)
    const lacks = side === 'books' ? left - sees : sees - right
    if (lacks <= 0) return []
    const step = right - plan.board.right
    const steps = Math.ceil(lacks / step)
    if (steps > this.made) {
      this.made = steps
      const far = steps * step
      const [from, to] =
        side === 'books' ? [left - far, left] : [right, right + far]
      this.renderer.solid(this.name, this.make(plan, from, to))
    }
    return [this.name]
  }
}

/** How far out along a wall one sees, away from the corner. */
export function edgeOf(plan: Plan, side: Side, frame: Frame, shift: Point) {
  const { viewer, ahead } = facing(plan, side, frame, shift)
  const { width, eye, lens, aside } = frame
  const out = side === 'books' ? -1 : 1
  const slope = (aside + (out * width) / 2) / (eye * lens)
  const [x, z] = [ahead[0] - slope * ahead[2], ahead[2] + slope * ahead[0]]
  return viewer[0] + (x * (viewer[2] - plan.wall)) / Math.max(-z, 0.05)
}
