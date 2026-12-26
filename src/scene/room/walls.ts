import { Mesh, type Point } from '../geometry'
import type { Frame, Program, Renderer } from '../renderer'
import { paintFor, paintWith, tone } from './paint'
import type { Painter, Plan } from './plan'

/** How far everything goes on beyond what one sees. */
const FAR = 9000
const PAINT = tone('#d6c7ac', '#443f3c')
/** How much of the wall the picture of the plaster stands for. */
const TILE = 525

const main = `
uniform vec3 colour;
uniform float tile;
uniform sampler2D plaster;

void main(){
  vec2 st = at.xy * vec2(1, -1) * tile;
  // Up close the strokes of the trowel, which tilt the wall a little: red and green.
  vec3 fine = texture(plaster, st).rgb;
  vec2 slope = (fine.rg * 255. - 128.) / 127. * .25;
  // From further away only soft clouds: the same picture, turned and much larger.
  vec2 clouds = vec2(texture(plaster, vec2(st.y, -st.x) * .19 + .37, 1.).b, texture(plaster, st * .083 + .61, 1.).b) - .502;
  vec3 paint = colour * (1. + .12 * (fine.b - .502) + .16 * (clouds.x + clouds.y));
  vec3 n = normalize(vec3(-slope.x, slope.y, 1));
  result = shown(paint * lit(at, n, shaded(at, toLamp(at)), roomy(at)));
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
    const { gl, at, draw, made } = paintWith(renderer, program, {
      ...{ frame, shift, plan },
    })
    made('plaster')
    gl.uniform3fv(at('colour'), PAINT(plan.isDark))
    gl.uniform1f(at('tile'), 1 / (TILE * plan.k))
    draw('plaster')
  }
}
