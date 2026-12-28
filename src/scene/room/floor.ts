import type { Point } from '../geometry'
import type { Frame } from '../stage'
import type { Program } from '../program'
import type { Renderer } from '../renderer'
import { ENAMEL } from '../whiteboard/laminate'
import { OAK, boards } from './boards'
import { overRoom } from './ceiling'
import { PANELS, WALL } from './colours'
import { bindFloorLight, floorLight } from './floorLight'
import type { Side } from './fold'
import { BAND, MAPLE, inlay } from './inlay'
import { paintFor, paintWith, tone } from './paint'
import type { Painter, Plan } from './plan'
import { varnish } from './varnish'

/** The wall that its boards run to. It is told as that one is. */
const SIDE: Side = 'board'

/** The rest of the room, as its varnish mirrors it, next to the white of the board. */
const WALNUT = tone('#7a5a42', '#4a3020')

const main = `
uniform vec3 colour;
${boards}
${floorLight}
${varnish}
${inlay}
void main(){
  // How far it is from the skirting, the one of either wall.
  vec2 from = max(vec2(at.z - corner.y, abs(at.x - meets.x)) - 20. * laid.y, 0.) / laid.y;
  float off = min(from.x, from.y);
  // The floor in front of the reader is there, but nothing on it is to be looked at.
  float quiet = smoothstep(900., 3600., off);
  Boards oak_ = boardsAt(at, quiet);
  oak_ = inlaid(at, from, oak_);
  vec3 n = normalize(vec3(-oak_.bent.x, 1, -oak_.bent.y)), v = normalize(viewer - at);
  float rough = clamp(.17 + .1 * oak_.dull, .1, .3);
  // Far from the walls the varnish is worn.
  float worn = 1. / (1. + off * off / 7.e6), glance = glancing(max(dot(n, v), 0.), oak_.dull) * oak_.whole;
  float left = seated(at, from);
  vec3 window, wall = mirroredRoom(at, reflect(-v, n), rough, oak_.bent, window);
  // It lies over the wood and hides little of it, or what is dark there would look like dirt.
  vec3 c = colour * oak_.tone * onFloor(at, from, left) * (1. - .4 * glance);
  // In the corner under the skirting there is little to be mirrored either, and old varnish is
  // as yellow as honey.
  c += (wall * worn + window) * vec3(1, .93, .8) * glance * left;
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
      // The first of them lie in the corner of the room.
      gl.uniform2f(at('laid'), corner, k)
      gl.uniform1f(at('inwards'), SIDE === 'board' ? 1 : -1)
      gl.uniform3f(at('caseFrom'), left, foot, wall)
      gl.uniform3f(at('caseTo'), right, top, front)
      bindFloorLight(gl, at, plan, SIDE)
      gl.uniform3fv(at('wallTone'), WALL(isDark))
      gl.uniform3fv(at('panelTone'), PANELS(isDark))
      gl.uniform3fv(at('woodTone'), WALNUT(isDark))
      gl.uniform3fv(at('boardTone'), ENAMEL(isDark))
      gl.uniform3fv(at('bandTone'), BAND(isDark))
      gl.uniform3fv(at('mapleTone'), MAPLE(isDark))
      gl.uniform1f(at('railAt'), rail)
    })
    made('oak', 'wear', 'walnut')
    draw('floor')
  }
}
