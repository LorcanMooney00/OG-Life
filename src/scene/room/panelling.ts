import { Mesh, type Point } from '../geometry'
import type { Frame, Program, Renderer } from '../renderer'
import { paintFor, paintWith, tone } from './paint'
import type { Painter, Plan } from './plan'

const FAR = 9000
const PAINT = tone('#d9d3c7', '#353330')

const main = `
uniform vec3 colour;
void main(){
  vec3 way = toLamp(at);
  result = shown(colour * lit(at, normalize(facing), shaded(at, way), roomy(at)));
}`

/** The painted wood from the rail down to the floor. */
export class Panelling implements Painter {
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
    const { wall, rail, floor, k } = plan
    this.renderer.solid(
      'panelling',
      new Mesh()
        .sheet(-FAR, floor, FAR, rail, wall + 1, 1)
        .box([-FAR, rail - 22 * k, wall], [FAR, rail, wall + 20 * k], 4, 400)
        .box([-FAR, floor, wall], [FAR, floor + 90 * k, wall + 14 * k], 4, 400),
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
    gl.uniform3fv(at('colour'), PAINT(plan.isDark))
    draw('panelling')
  }
}
