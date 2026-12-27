import type { Mesh, Point } from '../geometry'
import type { Frame, Renderer } from '../renderer'
import { endsOf } from './ends'
import type { Plan } from './plan'

/**
 * What there is of a surface past the ends of the room. Only whoever has a wide board very
 * small sees any of that, and mostly in a low window. So it isn't made before, and the rest
 * of the room is the same with it and without it.
 */
export class Further {
  private renderer: Renderer
  private name: string
  /** Makes all of the surface from one place across the room to another. */
  private make: (plan: Plan, from: number, to: number) => Mesh
  private plan?: Plan
  /** How far there is any to the left and to the right by now, in steps as long as the wall
   * goes on beside the board. */
  private made = [0, 0]

  constructor(renderer: Renderer, name: string, make: Further['make']) {
    this.renderer = renderer
    this.name = name
    this.make = make
  }

  /** The names of what is in sight of it, with all of the room moved like that. */
  inSight(plan: Plan, { eye, width }: Frame, [x, , z]: Point) {
    if (plan !== this.plan) this.made = [0, 0]
    this.plan = plan
    const [left, right] = endsOf(plan)
    const half = ((width / 2) * (eye - z - plan.wall)) / eye
    const step = right - plan.board.right
    return [left + x + half, half - x - right].flatMap((lacks, side) => {
      if (lacks <= 0) return []
      const name = `${this.name} ${side ? 'right' : 'left'}`
      const steps = Math.ceil(lacks / step)
      if (steps > this.made[side]) {
        this.made[side] = steps
        const far = steps * step
        const [from, to] = side ? [right, right + far] : [left - far, left]
        this.renderer.solid(name, this.make(plan, from, to))
      }
      return name
    })
  }
}
