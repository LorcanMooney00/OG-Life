import type { Point } from '../geometry'
import type { Frame, Program, Renderer } from '../renderer'
import { OAK } from './boards'
import { paintFor, paintWith, tone } from './paint'
import type { Painter, Plan } from './plan'
import { ROWS, shader } from './satin'
import { sectionsOf } from './sections'
import { divided, type Fields, SOFT, STILE, wainscot } from './wainscot'

/** How far it goes on to either side. */
const FAR = 9000
const PAINT = tone('#e3dac9', '#47423f')

/** The painted wood from the rail down to the floor. */
export class Panelling implements Painter {
  programs: Program[]
  private renderer: Renderer
  private sections: WebGLTexture
  private plan?: Plan
  private fields?: Fields
  /** What it was built for. */
  private built = ''

  constructor(renderer: Renderer) {
    this.renderer = renderer
    this.programs = [paintFor(renderer, shader)]
    this.sections = sectionsOf(
      renderer.stage,
      ROWS.map((row) => ({ ...row, soft: SOFT })),
    )
  }

  arrange(plan: Plan) {
    this.plan = plan
    this.fields = divided(plan)
    const key = [plan.k, plan.wall, ...Object.values(this.fields)].join()
    if (key === this.built) return
    this.built = key
    this.renderer.solid('panelling', wainscot(plan, this.fields, FAR))
  }

  draw(frame: Frame, shift: Point) {
    const { plan, fields, renderer, programs, sections } = this
    if (!plan || !fields) return
    const [program] = programs
    const { gl, at, made, draw } = paintWith(renderer, program, {
      frame,
      shift,
      plan,
    })
    const { k, rail, floor, isDark } = plan
    const { first, pitch, low, high } = fields
    made('paint')
    gl.uniform3fv(at('colour'), PAINT(isDark))
    gl.uniform3fv(at('oakTone'), OAK(isDark))
    gl.uniform4f(
      at('field'),
      ...([first + pitch / 2, (low + high) / 2] as const),
      ...([(pitch - STILE * k) / 2, (high - low) / 2] as const),
    )
    gl.uniform4f(at('measure'), pitch, rail, floor, k)
    gl.activeTexture(gl.TEXTURE1)
    gl.bindTexture(gl.TEXTURE_2D_ARRAY, sections)
    gl.uniform1i(at('sections'), 1)
    draw('panelling')
  }
}
