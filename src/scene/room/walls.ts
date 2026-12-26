import { Mesh, type Point } from '../geometry'
import type { Frame, Program, Renderer } from '../renderer'
import { paintFor, paintWith, tone } from './paint'
import type { Painter, Plan } from './plan'

/** How far everything goes on beyond what one sees. */
const FAR = 9000
const PAINT = tone('#e4d6bd', '#54463a')

const main = `
uniform vec3 colour;
void main(){
  vec3 way = toLamp(at);
  result = shown(colour * lit(at, normalize(facing), shaded(at, way), roomy(at)));
}`

/** The plaster over the rail. */
export class Walls implements Painter {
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
    const { wall, rail } = plan
    // Not behind the bookcase, or it would shine through between the boards of that.
    const { left, right, top, foot } = plan.bookcase
    const [l, r, t, b] = [left + 4, right - 4, top - 4, foot + 4]
    this.renderer.solid(
      'plaster',
      new Mesh()
        .sheet(-FAR, rail, FAR, b, wall, 1)
        .sheet(-FAR, b, l, t, wall, 1)
        .sheet(r, b, FAR, t, wall, 1)
        .sheet(-FAR, t, FAR, t + FAR, wall, 1),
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
    draw('plaster')
  }
}
