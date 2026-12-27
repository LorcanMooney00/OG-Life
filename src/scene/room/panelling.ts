import type { Point } from '../geometry'
import type { Frame, Program, Renderer } from '../renderer'
import { endsOf } from './ends'
import { Further } from './further'
import { paintFor, paintWith, tone } from './paint'
import type { Painter, Plan } from './plan'
import { ROWS, shader } from './satin'
import { sectionsOf } from './sections'
import { divided, type Fields, SOFT, STILE, wainscot } from './wainscot'

/** A little darker than it looks, as what shines on it comes on top. */
const PAINT = tone('#ddd5c1', '#403c3b')

/** The numbers of the fields that are there between two places, or partly. */
const numbers = ({ first, pitch }: Fields, from: number, to: number) => [
  Math.floor((from - first) / pitch),
  Math.ceil((to - first) / pitch),
]

/** The painted wood from the rail down to the floor. */
export class Panelling implements Painter {
  programs: Program[]
  private renderer: Renderer
  private further: Further
  private sections: WebGLTexture
  private plan?: Plan
  private fields?: Fields
  /** What it was built for, and up to which field. */
  private built = ''
  private to = 0

  constructor(renderer: Renderer) {
    this.renderer = renderer
    // Where the last field is there twice, both look the same.
    this.further = new Further(renderer, 'panelling', (plan, from, to) => {
      const fields = divided(plan)
      return wainscot(plan, fields, numbers(fields, from, to))
    })
    this.programs = [paintFor(renderer, shader)]
    this.sections = sectionsOf(
      renderer.stage,
      ROWS.map((row) => ({ ...row, soft: SOFT })),
    )
  }

  arrange(plan: Plan) {
    this.plan = plan
    const fields = (this.fields = divided(plan))
    const [left, right] = endsOf(plan)
    const [from, to] = numbers(fields, left, right)
    const key = [plan.k, plan.wall, from, ...Object.values(fields)].join()
    // What is there may go on further than it has to, if the board was wider before.
    if (key === this.built && to <= this.to) return
    this.built = key
    this.to = to
    this.renderer.solid('panelling', wainscot(plan, fields, [from, to]))
  }

  draw(frame: Frame, shift: Point) {
    const { plan, fields, renderer, programs, sections } = this
    if (!plan || !fields) return
    const [program] = programs
    const { made, draw } = paintWith(
      renderer,
      program,
      { frame, shift, plan },
      (gl, at) => {
        const { k, rail, floor, isDark } = plan
        const { first, pitch, low, high } = fields
        gl.uniform3fv(at('colour'), PAINT(isDark))
        gl.uniform4f(
          at('field'),
          ...([first + pitch / 2, (low + high) / 2] as const),
          ...([(pitch - STILE * k) / 2, (high - low) / 2] as const),
        )
        gl.uniform4f(at('measure'), pitch, rail, floor, k)
        gl.uniform1i(at('sections'), 1)
      },
    )
    made('paint')
    const { gl } = renderer.stage
    gl.activeTexture(gl.TEXTURE1)
    gl.bindTexture(gl.TEXTURE_2D_ARRAY, sections)
    draw('panelling', ...this.further.inSight(plan, frame, shift))
  }
}
