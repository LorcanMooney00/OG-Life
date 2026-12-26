import { Mesh, type Point } from '../geometry'
import type { Frame, Program, Renderer } from '../renderer'
import { paintFor, paintWith, tone } from '../room/paint'
import type { Painter, Pens as Places, Plan } from '../room/plan'

const INKS = {
  blue: tone('#1f4fb0', '#2f62c8'),
  green: tone('#0f7a45', '#1c9058'),
  black: tone('#26262a', '#3a3a40'),
}
const LONG = 78
const THICK = 13

const main = `
uniform vec3 colour;
void main(){
  vec3 n = normalize(facing), v = normalize(viewer - at);
  float seen = past(at, toLamp(at), boxFrom[0], boxTo[0]);
  result = shown(colour * lit(at, n, seen, 1.) + around(reflect(-v, n), at, .3) * .06);
}`

/** What lies on the ledge of the board: a pen under what is written with it. */
export class Pens implements Painter {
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
    const { foot, front } = plan.board
    for (const [ink, x] of Object.entries(plan.pens))
      this.renderer.solid(
        'pen-' + ink,
        new Mesh().box(
          [x - LONG / 2, foot, front + 26],
          [x + LONG / 2, foot + THICK, front + 26 + THICK],
          4,
          400,
        ),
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
    for (const ink of Object.keys(plan.pens) as (keyof Places)[]) {
      gl.uniform3fv(at('colour'), INKS[ink](plan.isDark))
      draw('pen-' + ink)
    }
  }
}
