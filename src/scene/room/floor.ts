import type { Point } from '../geometry'
import type { Frame, Program, Renderer } from '../renderer'
import { OAK, boards } from './boards'
import { overRoom } from './ceiling'
import type { Side } from './fold'
import { paintFor, paintWith, tone } from './paint'
import type { Painter, Plan } from './plan'
import { varnish } from './varnish'

/** The wall that its boards run to. It is told as that one is. */
const SIDE: Side = 'board'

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
  vec2 from = max(vec2(at.z - corner.y, abs(at.x - meets.x)) - 20. * laid.y, 0.) / laid.y;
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
  vec3 faces = from.x < from.y ? vec3(0, 0, 1) : vec3(inwards, 0, 0);
  if (last < 1.) c = mix(panelTone * steady(at, faces, 1., roomy(at)), c, last);
  result = shown(c * (1. - .2 * quiet));
}`

/** The boards of the floor, from both walls to behind the reader. */
export class Floor implements Painter {
  programs: Program[]
  private renderer: Renderer
  private plan?: Plan

  constructor(renderer: Renderer) {
    this.renderer = renderer
    this.programs = [paintFor(renderer, main)]
  }

  arrange(plan: Plan) {
    this.plan = plan
    this.renderer.solid('floor', overRoom(plan, plan.floor, 1, SIDE))
  }

  draw(frame: Frame, shift: Point) {
    const { plan, renderer, programs } = this
    if (!plan) return
    const [program] = programs
    const picture = { frame, shift, plan, side: SIDE }
    const { made, draw } = paintWith(renderer, program, picture, (gl, at) => {
      const { bookcase, corner, wall, k, rail, isDark } = plan
      const { left, right, foot, top, front } = bookcase
      gl.uniform3fv(at('colour'), OAK(isDark))
      // The first of them lies along the other wall.
      gl.uniform2f(at('laid'), corner, k)
      gl.uniform1f(at('inwards'), SIDE === 'board' ? 1 : -1)
      gl.uniform3f(at('caseFrom'), left, foot, wall)
      gl.uniform3f(at('caseTo'), right, top, front)
      gl.uniform3fv(at('wallTone'), WALL(isDark))
      gl.uniform3fv(at('panelTone'), PANELS(isDark))
      gl.uniform3fv(at('woodTone'), WALNUT(isDark))
      gl.uniform3fv(at('boardTone'), ENAMEL(isDark))
      gl.uniform1f(at('railAt'), rail)
    })
    made('oak', 'wear')
    draw('floor')
  }
}
