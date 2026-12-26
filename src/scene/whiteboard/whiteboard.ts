import { Mesh, type Point } from '../geometry'
import type { Frame, Program, Renderer } from '../renderer'
import { paintFor, paintWith, tone } from '../room/paint'
import type { Painter, Plan } from '../room/plan'

/** How wide the frame is, how far it stands out before the enamel, and the ledge: how
 * high, and how deep. */
const FRAME = 14
const OUT = 8
const LEDGE = [16, 52]

const ENAMEL = tone('#f0efea', '#111214')
const METAL = tone('#b4b5b2', '#4c4c4e')

const enamel = `
uniform vec3 colour;
void main(){
  vec3 n = normalize(facing), v = normalize(viewer - at);
  // The board doesn't stand in its own light, only in the bookcase's.
  float seen = past(at, toLamp(at), boxFrom[0], boxTo[0]);
  vec3 c = colour * lit(at, n, seen, 1.) + around(reflect(-v, n), at, .35) * .03;
  result = shown(c);
}`
const metal = `
uniform vec3 colour;
void main(){
  vec3 n = normalize(facing), v = normalize(viewer - at);
  float seen = past(at, toLamp(at), boxFrom[0], boxTo[0]);
  vec3 c = colour * (.55 * lit(at, n, seen, 1.) + .8 * around(reflect(-v, n), at, .4));
  result = shown(c);
}`

/** The board itself, without what is written on it, which is the page. */
export class Whiteboard implements Painter {
  programs: Program[]
  private renderer: Renderer
  private plan?: Plan

  constructor(renderer: Renderer) {
    this.renderer = renderer
    this.programs = [enamel, metal].map((main) => paintFor(renderer, main))
  }

  load() {
    return Promise.resolve()
  }

  arrange(plan: Plan) {
    this.plan = plan
    const { renderer } = this
    const { left, right, top, foot, front } = plan.board
    const { wall } = plan
    renderer.solid('enamel', new Mesh().sheet(left, foot, right, top, front, 1))
    const out = front + OUT
    renderer.solid(
      'board-frame',
      new Mesh()
        .box([left, top - FRAME, wall], [right, top, out], 2, 400)
        .box([left, foot, wall], [right, foot + FRAME, out], 2, 400)
        .box([left, foot, wall], [left + FRAME, top, out], 2, 400)
        .box([right - FRAME, foot, wall], [right, top, out], 2, 400)
        .box(
          [left, foot - LEDGE[0], wall],
          [right, foot, front + LEDGE[1]],
          2,
          400,
        ),
    )
  }

  draw(frame: Frame, shift: Point) {
    const { plan, renderer, programs } = this
    if (!plan) return
    const parts = [
      ['enamel', ENAMEL],
      ['board-frame', METAL],
    ] as const
    for (const [i, [name, colour]] of parts.entries()) {
      const { gl, at, draw } = paintWith(renderer, programs[i], {
        ...{ frame, shift, plan },
      })
      gl.uniform3fv(at('colour'), colour(plan.isDark))
      draw(name)
    }
  }
}
