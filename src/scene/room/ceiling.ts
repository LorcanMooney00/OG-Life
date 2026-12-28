import { bindCeilingLight, ceilingLight } from './ceilingLight'
import { CEILING } from './colours'
import { Mesh, type Point } from '../geometry'
import type { Frame } from '../stage'
import type { Program } from '../program'
import type { Renderer } from '../renderer'
import type { Side } from './fold'
import { paintFor, paintWith } from './paint'
import type { Painter, Plan } from './plan'
import { bindPlasterwork, plasterwork } from './plasterwork'
import { rosette } from './rosette'

/** How far it goes on from each wall into the room, out of everyone's sight. */
export const DEEP = 30000

const main = `${plasterwork}${rosette}${ceilingLight}
uniform vec3 colour;
void main(){
  vec4 met = metAt(at);
  Plasterwork work = pastRib(plasterworkAt(met.xyz), met.w);
  addRosette(at, work);
  vec3 hand = uneven(at);
  work.slope += hand.xy;
  result = shown(colour * work.tone * hand.z * onCeiling(met, work));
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
    const { draw, made } = paintWith(renderer, program, picture, (gl, at) => {
      gl.uniform3fv(at('colour'), CEILING(plan.isDark))
      bindPlasterwork(gl, at, plan)
      bindCeilingLight(gl, at, plan)
    })
    made('plaster')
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
