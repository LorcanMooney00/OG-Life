import { Mesh, type Point } from '../geometry'
import type { Frame, Program, Renderer } from '../renderer'
import { endsOf } from './ends'
import { Further } from './further'
import { paintFor, paintWith, tone } from './paint'
import type { Painter, Plan } from './plan'

/** How far it goes on from the wall into the room, which is behind the reader. */
const DEEP = 16000
const PAINT = tone('#ece6da', '#3a3431')

const main = `
uniform vec3 colour;
void main(){
  // Less of the light gets into the corners between it and the walls.
  vec2 far = max(vec2(at.z - corner.y, meets.x - at.x), 0.);
  far = .5 + .5 * far * inversesqrt(far * far + 40. * corner.z * corner.z);
  result = shown(colour * mix(.55, 1., far.x * far.y));
}`

const ceilingBetween = ({ wall, ceiling }: Plan, from: number, to: number) =>
  new Mesh().grid(1, 1, (u, v) => [
    [from + (to - from) * u, ceiling, wall + DEEP * v],
    [0, -1, 0],
    u,
    v,
  ])

/** The ceiling, which one sees from further away. */
export class Ceiling implements Painter {
  programs: Program[]
  private renderer: Renderer
  private further: Further
  private plan?: Plan

  constructor(renderer: Renderer) {
    this.renderer = renderer
    this.further = new Further(renderer, 'ceiling', 'books', ceilingBetween)
    this.programs = [paintFor(renderer, main)]
  }

  arrange(plan: Plan) {
    this.plan = plan
    const [left] = endsOf(plan)
    this.renderer.solid('ceiling', ceilingBetween(plan, left, plan.corner))
  }

  draw(frame: Frame, shift: Point) {
    const { plan, renderer, programs } = this
    if (!plan) return
    const [program] = programs
    const picture = { frame, shift, plan }
    const { draw } = paintWith(renderer, program, picture, (gl, at) =>
      gl.uniform3fv(at('colour'), PAINT(plan.isDark)),
    )
    draw('ceiling', ...this.further.inSight(plan, frame, shift))
  }
}
