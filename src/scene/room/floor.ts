import { Mesh, type Point } from '../geometry'
import type { Frame, Program, Renderer } from '../renderer'
import { paintFor, paintWith, tone } from './paint'
import type { Painter, Plan } from './plan'

const FAR = 9000
const WOOD = tone('#9a6d47', '#4a3324')

const main = `
uniform vec3 colour;
void main(){
  vec3 n = normalize(facing), v = normalize(viewer - at);
  vec3 c = colour * lit(at, n, 1., roomy(at));
  float glance = pow(1. - max(dot(n, v), 0.), 5.);
  c += around(reflect(-v, n), at, .4) * (.03 + .4 * glance);
  result = shown(c);
}`

/** The boards of the floor, from the wall to behind the reader. */
export class Floor implements Painter {
  programs: Program[]
  private renderer: Renderer
  private plan?: Plan

  constructor(renderer: Renderer) {
    this.renderer = renderer
    this.programs = [paintFor(renderer, main)]
  }

  load() {
    return Promise.resolve()
  }

  arrange(plan: Plan) {
    this.plan = plan
    const { wall, floor } = plan
    this.renderer.solid(
      'floor',
      new Mesh().grid(1, 1, (u, v) => [
        [FAR * (2 * u - 1), floor, wall + FAR * (1 - v)],
        [0, 1, 0],
        FAR * (2 * u - 1),
        FAR * (1 - v),
      ]),
    )
  }

  draw(frame: Frame, shift: Point) {
    const { plan, renderer, programs } = this
    if (!plan) return
    const [program] = programs
    const { gl, at, draw } = paintWith(renderer, program, {
      frame,
      shift,
      plan,
    })
    gl.uniform3fv(at('colour'), WOOD(plan.isDark))
    draw('floor')
  }
}
