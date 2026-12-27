import { Mesh, type Point } from '../geometry'
import type { Frame, Program, Renderer } from '../renderer'
import { paintFor, paintWith, tone } from './paint'
import type { Side } from './fold'
import type { Painter, Plan } from './plan'

/** How far it goes on from each wall into the room, out of everyone's sight. */
export const DEEP = 30000
const PAINT = tone('#ece6da', '#443b33')

/** What it gets all over, and how much more right over the lamp, or beside the windows by day.
 * How far that goes, for a \`k\` of 1. */
const LIGHT = {
  light: { low: [0.85, 0.828, 0.822], more: [0.28, 0.285, 0.3], wide: 5200 },
  dark: { low: [0.2, 0.155, 0.12], more: [1.7, 1.13, 0.66], wide: 1500 },
}

const main = `
uniform vec3 colour, low, more;
uniform float wide;
void main(){
  vec2 to = (at.xz - lampAt.xz) * wide, far = max(vec2(at.z - corner.y, abs(at.x - meets.x)), 0.);
  vec3 c = colour * (low + more / (1. + dot(to, to)));
  // Less of it gets in between the ceiling and the walls, and that has their colour.
  vec3 shut = takes(vec3(far, 1e6), 9. * corner.z);
  shut.x = 1. - (1. - .2 * shut.x) * (1. - .2 * shut.y);
  result = shown(c * (1. - shut.x * vec3(.9, 1., 1.16)));
}`

/** The ceiling, which one sees from further away. */
export class Ceiling implements Painter {
  programs: Program[]
  private renderer: Renderer
  private plan?: Plan

  constructor(renderer: Renderer) {
    this.renderer = renderer
    this.programs = [paintFor(renderer, main)]
  }

  arrange(plan: Plan) {
    this.plan = plan
    this.renderer.solid('ceiling', overRoom(plan, plan.ceiling, -1))
  }

  draw(frame: Frame, shift: Point) {
    const { plan, renderer, programs } = this
    if (!plan) return
    const [program] = programs
    const picture = { frame, shift, plan }
    const { draw } = paintWith(renderer, program, picture, (gl, at) => {
      const { isDark, k } = plan
      const { low, more, wide } = LIGHT[isDark ? 'dark' : 'light']
      gl.uniform3fv(at('colour'), PAINT(isDark))
      gl.uniform3fv(at('low'), low)
      gl.uniform3fv(at('more'), more)
      gl.uniform1f(at('wide'), 1 / (wide * k))
    })
    draw('ceiling')
  }
}

/** A sheet all over the room at that height, from both of its walls on, as one of them has
 * it. It faces up or down. */
export const overRoom = (
  { wall, corner }: Pick<Plan, 'wall' | 'corner'>,
  y: number,
  up: 1 | -1,
  side: Side = 'books',
) =>
  new Mesh().grid(12, 12, (u, v) => [
    [corner + (side === 'books' ? -DEEP : DEEP) * u, y, wall + DEEP * v],
    [0, up, 0],
    u,
    v,
  ])
