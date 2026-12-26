import { Mesh, type Point } from '../geometry'
import type { Frame, Program, Renderer } from '../renderer'
import { endsOf } from './ends'
import { paintFor, paintWith, tone } from './paint'
import type { Painter, Plan } from './plan'

/** How far it goes on over the bookcase, out of everyone's sight. */
const HIGH = 9000
const PAINT = tone('#d6c7ac', '#443f3c')
/** How much of the wall a metre is. */
const METRE = 700

const main = `
uniform vec3 colour;
uniform float metre;
uniform sampler2D plaster;

void main(){
  vec2 st = at.xy * vec2(1, -1) * metre;
  // The traces of the trowel, which are only seen up close, tilt the wall a little.
  vec2 slope = (texture(plaster, st / .75).rg * 255. - 128.) / 127. * .25;
  // From further away there are soft clouds in it, which one hardly sees: the same
  // picture, turned and larger.
  float cloud = texture(plaster, vec2(dot(st, vec2(.94, -.34)), dot(st, vec2(.34, .94))) / 2.6).b - .502;
  vec3 n = normalize(vec3(-slope.x, slope.y, 1));
  float open_ = roomy(at);
  vec3 light = lit(at, n, shaded(at, toLamp(at)), open_);
  // It is dull, but not quite: even in the shade it shows a little of the warm room.
  vec3 shine = vec3(.017, .0145, .012) * soft(at, n) * open_;
  result = shown(colour * (1. + .05 * cloud) * light + shine);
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
    const [from, to] = endsOf(plan)
    this.renderer.solid(
      'plaster',
      new Mesh()
        .sheet(from, rail, to, b, wall, 1)
        .sheet(from, b, l, t, wall, 1)
        .sheet(r, b, to, t, wall, 1)
        .sheet(from, t, to, t + HIGH, wall, 1),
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
    gl.uniform1f(at('metre'), 1 / (METRE * plan.k))
    draw('plaster')
  }
}
