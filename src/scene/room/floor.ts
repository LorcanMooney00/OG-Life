import { Mesh, type Point } from '../geometry'
import type { Frame, Program, Renderer } from '../renderer'
import { OAK, boards } from './boards'
import { endsOf } from './ends'
import { Further } from './further'
import { paintFor, paintWith, tone } from './paint'
import type { Painter, Plan } from './plan'
import { varnish } from './varnish'

/** How far it goes on from the wall into the room, which is behind the reader. */
const DEEP = 16000

/** The rest of the room, as its varnish mirrors it. */
const WALL = tone('#d6c7ac', '#443f3c')
const PANELS = tone('#e3dac9', '#47423f')
const WALNUT = tone('#7a5a42', '#4a3020')
const ENAMEL = tone('#f0efea', '#17191c')

const main = `
uniform vec3 colour;
${boards}
${varnish}
void main(){
  // How far it is from the skirting, the one of either wall.
  vec2 from = max(vec2(at.z - corner.y, meets.x - at.x) - 20. * laid.y, 0.) / laid.y;
  float off = min(from.x, from.y);
  // The floor in front of the reader is there, but nothing on it is to be looked at.
  float quiet = smoothstep(900., 3600., off);
  Boards oak_ = boardsAt(at, quiet);
  vec3 n = normalize(vec3(-oak_.bent, 1, 0)), v = normalize(viewer - at);
  float rough = clamp(.33 + .12 * oak_.dull, .2, .6);
  // Right at the skirting hardly any light gets in. Far from there the varnish is worn.
  float open_ = roomy(at).x * (1. - .5 * exp(-off / 3.)), worn = 1. / (1. + off * off / 7.e6);
  float glance = min(.29, 1.15 * mirrors(max(dot(n, v), 0.), rough)) * oak_.whole;
  vec3 window, wall = mirroredRoom(at, reflect(-v, n), rough, oak_.bent, window);
  vec3 c = colour * oak_.tone * lit(at, vec3(0, 1, 0), 1., open_) * (1. - glance * worn);
  c += (wall * worn + window) * glance * open_;
  // The foot of the skirting is so level that it would jump from one row of dots to the next.
  // So the last dot in front of it goes over into the paint.
  vec2 dot_ = fine * away(at) * (abs(at - viewer).zx / (viewer.y - at.y) + abs(ahead).xz);
  vec2 ends = clamp(from * laid.y / dot_ - .25, 0., 1.);
  float last = min(ends.x, ends.y);
  if (last < 1.) c = mix(panelTone * steady(at, vec3(0, 0, 1), shaded(at, toLamp(at)), roomy(at)), c, last);
  result = shown(c * (1. - .2 * quiet));
}`

const floorBetween = ({ wall, floor }: Plan, from: number, to: number) =>
  new Mesh().grid(12, 12, (u, v) => [
    [from + (to - from) * u, floor, wall + DEEP * (1 - v)],
    [0, 1, 0],
    u,
    v,
  ])

/** The boards of the floor, from the wall to behind the reader. */
export class Floor implements Painter {
  programs: Program[]
  private renderer: Renderer
  private further: Further
  private plan?: Plan

  constructor(renderer: Renderer) {
    this.renderer = renderer
    this.further = new Further(renderer, 'floor', 'books', floorBetween)
    this.programs = [paintFor(renderer, main)]
  }

  arrange(plan: Plan) {
    this.plan = plan
    const [left] = endsOf(plan)
    this.renderer.solid('floor', floorBetween(plan, left, plan.corner))
  }

  draw(frame: Frame, shift: Point) {
    const { plan, renderer, programs } = this
    if (!plan) return
    const [program] = programs
    const picture = { frame, shift, plan }
    const { made, draw } = paintWith(renderer, program, picture, (gl, at) => {
      const { corner, k, rail, isDark } = plan
      gl.uniform3fv(at('colour'), OAK(isDark))
      // The first of them begins at the wall with the board, and lies along that.
      gl.uniform2f(at('laid'), corner, k)
      gl.uniform3fv(at('wallTone'), WALL(isDark))
      gl.uniform3fv(at('panelTone'), PANELS(isDark))
      gl.uniform3fv(at('woodTone'), WALNUT(isDark))
      gl.uniform3fv(at('boardTone'), ENAMEL(isDark))
      gl.uniform1f(at('railAt'), rail)
    })
    made('oak', 'wear')
    draw('floor', ...this.further.inSight(plan, frame, shift))
  }
}
