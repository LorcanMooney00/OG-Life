import { Mesh, type Point } from '../../../src/scene/geometry'
import type {
  Frame,
  Picture,
  Program,
  Renderer,
} from '../../../src/scene/renderer'
import { paintFor, paintWith, tone } from '../../../src/scene/room/paint'
import type { Painter, Plan } from '../../../src/scene/room/plan'
import { bindLying, lying } from '../../../src/scene/whiteboard/lying'

type Section = [z: number, y: number][]
// The lower side of the frame and the ledge, cut across, from the foot of the board.
const FRAME: Section = [
  ...([
    [-23, -6],
    [3.2, -6],
    [5.2, -5.3],
    [6.8, -3.6],
    [7.5, -1],
  ] as Section),
  ...([
    [7.5, 2.8],
    [6.8, 4.5],
    [5.6, 5.3],
    [4.9, 6.2],
    [4.7, 7.5],
  ] as Section),
  ...([
    [5.1, 9.1],
    [5.3, 10.8],
    [4.7, 12.5],
    [3.4, 13.6],
    [2.3, 14],
  ] as Section),
]
const BRASS: Section = [
  [1.3, 14],
  [2.9, 14],
  [3.5, 14.8],
  [3.2, 16.6],
  [1.5, 17.7],
  [-0.6, 18],
]
const LEDGE: Section = [
  ...([
    [2, -6],
    [4.5, -7.6],
    [4.5, -7.6],
    [42, -7.6],
    [42, -7.6],
    [45, -5.6],
  ] as Section),
  ...([
    [47.5, -4.6],
    [50.5, -4.8],
    [53, -6.6],
    [54, -9.6],
    [53, -12.6],
    [50.4, -14.2],
  ] as Section),
  ...([
    [48.5, -14.8],
    [47.5, -16.4],
    [43, -17.6],
    [34, -19.4],
    [24, -23.4],
    [17, -29],
    [15, -32],
    [-23, -32],
  ] as Section),
]

const wood = `
uniform sampler2D walnut;
uniform float brass;
${lying}
void main(){
  vec3 n = normalize(facing), v = normalize(viewer - at), way = toLamp(at);
  vec4 grain = texture(walnut, st);
  n = normalize(n + vec3(0, (grain.a - .5) * .5, 0));
  vec2 left = among(at, n, way);
  float seen = past(at, way, boxFrom[0], boxTo[0]) * left.y;
  vec3 r = reflect(-v, n);
  float room = smoothstep(-.6, .1, r.z);
  float glance = .04 + .96 * pow(1. - clamp(dot(n, v), 0., 1.), 5.);
  vec3 c = linear(grain.rgb) * 1.1 * lit(at, n, seen, open * left.x) + mix(linear(grain.rgb) * .5, around(r, at, .45), room) * glance * open * left.x;
  vec3 gold = vec3(.72, .46, .16) * (.4 * lit(at, n, seen, open * left.x) + around(r, at, .3));
  result = shown(mix(c, gold, brass));
}`
const enamel = `
uniform vec3 colour;
${lying}
void main(){
  vec3 n = normalize(facing), v = normalize(viewer - at), way = toLamp(at);
  float seen = past(at, way, boxFrom[0], boxTo[0]);
  result = shown(colour * lit(at, n, seen, 1.) + around(reflect(-v, n), at, .35) * .03);
}`
const ENAMEL = tone('#f0efea', '#111214')
const WALL = tone('#d6ccbc', '#2d2a27')

/** The foot of the board, until the real one is here: only what is around the pens. */
export class StandIn implements Painter {
  programs: Program[]
  private renderer: Renderer
  private walnut?: Picture
  private plan?: Plan

  constructor(renderer: Renderer) {
    this.renderer = renderer
    this.programs = [wood, enamel].map((main) => paintFor(renderer, main))
  }

  load(walnut: Picture) {
    this.walnut = walnut
    return Promise.resolve()
  }

  arrange(plan: Plan) {
    this.plan = plan
    const { renderer } = this
    const { left, right, top, foot, front } = plan.board
    const along = (section: Section, shift: number) =>
      new Mesh().grid(1, section.length - 1, (u, v) => {
        const i = Math.round(v * (section.length - 1))
        const [z, y] = section[i]
        const [a, b] = [section[i - 1] ?? [z, y], section[i + 1] ?? [z, y]]
        const [dz, dy] = [b[0] - a[0], b[1] - a[1]]
        const long = Math.hypot(dz, dy) || 1
        const out: Point = [0, Math.abs(dz) > Math.abs(dy) ? 1 : 0.0001, 0]
        const flip = section === LEDGE ? 1 : -1
        const n: Point = [0, (flip * dz) / long, (-flip * dy) / long]
        const x = left + (right - left) * u
        const under = section === LEDGE && y < -15 ? 0.45 : 1
        return [
          [x, foot + y, front + z],
          long > 1 ? n : out,
          x / 380,
          (z - y) / 380 + shift,
          under,
        ]
      })
    renderer.solid('stand-frame', along(FRAME, 0.37))
    renderer.solid('stand-brass', along(BRASS, 0))
    renderer.solid('stand-ledge', along(LEDGE, 0.11))
    renderer.solid(
      'stand-enamel',
      new Mesh().sheet(left, foot + 17, right, top, front, 1),
    )
    renderer.solid(
      'stand-wall',
      new Mesh().sheet(-4000, -3000, 9000, 3000, plan.wall, 1),
    )
  }

  draw(frame: Frame, shift: Point) {
    const { plan, renderer, programs, walnut } = this
    if (!plan || !walnut) return
    const with_ = (i: number) => {
      const paint = paintWith(renderer, programs[i], { frame, shift, plan })
      bindLying(paint.gl, programs[i], plan)
      return paint
    }
    const { gl, at, draw } = with_(0)
    renderer.stage.texture(programs[0], 0, 'walnut', walnut.texture)
    gl.uniform1f(at('brass'), 0)
    draw('stand-ledge', 'stand-frame')
    gl.uniform1f(at('brass'), 1)
    draw('stand-brass')
    const flat = with_(1)
    gl.uniform3fv(flat.at('colour'), ENAMEL(plan.isDark))
    flat.draw('stand-enamel')
    gl.uniform3fv(flat.at('colour'), WALL(plan.isDark))
    flat.draw('stand-wall')
  }
}
