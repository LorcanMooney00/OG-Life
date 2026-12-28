import type { Point } from '../geometry'
import type { Frame, Program, Renderer } from '../renderer'
import { ENAMEL } from '../whiteboard/laminate'
import { OAK, boards } from './boards'
import { overRoom } from './ceiling'
import { PANELS, WALL } from './colours'
import { flat, type Side } from './fold'
import { BAND, MAPLE, inlay } from './inlay'
import { lampIn } from './lamp'
import { lookIn } from './looks'
import { paintFor, paintWith, tone } from './paint'
import type { Painter, Plan } from './plan'
import { varnish } from './varnish'

/** The wall that its boards run to. It is told as that one is. */
const SIDE: Side = 'board'

/** The rest of the room, as its varnish mirrors it, next to the white of the board. */
const WALNUT = tone('#7a5a42', '#4a3020')

/** How far the light of the bookcase goes on the floor before it, for a `k` of 1. */
const CANDLES = 620
/** The same for the pool that the lamp has there. */
const POOL = 1350

const main = `
uniform vec3 colour;
uniform vec4 pool;     // The middle of the pool of the lamp, one by how wide it is, and how strong.
uniform vec4 candles;  // Where the lights on the bookcase are, from where to where, and one by how far they reach.
${boards}
${varnish}
${inlay}
// What the lamp gives the floor in the evening on top of what it gives the walls, and what
// comes from the bookcase.
vec3 pools(vec3 p){
  vec2 to = (p.xz - pool.xy) * pool.z, off = vec2(p.x - candles.x, p.z - clamp(p.z, candles.y, candles.z)) * candles.w;
  float near = 1. / (1. + dot(to, to)), by = 1. / (1. + dot(off, off));
  return lampTone * (pool.w * near * near) + glowTone * (.5 * by * by);
}
void main(){
  // How far it is from the skirting, the one of either wall.
  vec2 from = max(vec2(at.z - corner.y, abs(at.x - meets.x)) - 20. * laid.y, 0.) / laid.y;
  float off = min(from.x, from.y);
  // The floor in front of the reader is there, but nothing on it is to be looked at.
  float quiet = smoothstep(900., 3600., off);
  Boards oak_ = boardsAt(at, quiet);
  oak_ = inlaid(at, from, oak_);
  vec3 n = normalize(vec3(-oak_.bent.x, 1, -oak_.bent.y)), v = normalize(viewer - at);
  float rough = clamp(.27 + .12 * oak_.dull, .18, .6);
  // Right at the skirting hardly any light gets in. Far from there the varnish is worn.
  float open_ = roomy(at).x * (1. - .5 * exp(-off / 3.)), worn = 1. / (1. + off * off / 7.e6);
  float glance = min(.35, 1.55 * mirrors(max(dot(n, v), 0.), rough)) * oak_.whole;
  vec3 window, wall = mirroredRoom(at, reflect(-v, n), rough, oak_.bent.x + oak_.bent.y, window);
  vec3 light = lit(at, vec3(0, 1, 0), pool.w > 0. ? .4 : 1., open_) + pools(at) * open_;
  vec3 c = colour * oak_.tone * light * (1. - glance * worn);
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
      // The first of them lie in the corner of the room.
      gl.uniform2f(at('laid'), corner, k)
      gl.uniform1f(at('inwards'), SIDE === 'board' ? 1 : -1)
      gl.uniform3f(at('caseFrom'), left, foot, wall)
      gl.uniform3f(at('caseTo'), right, top, front)
      const { pool } = lookIn(plan)
      const middle = lampIn(plan, SIDE).spot[0] - corner
      gl.uniform4f(
        at('pool'),
        ...([corner + middle, wall + middle, 1 / (POOL * k), pool] as const),
      )
      const [near, , from] = flat(plan, SIDE, [right, 0, front])
      const to = from + right - left
      gl.uniform4f(at('candles'), near, from, to, 1 / (CANDLES * k))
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
