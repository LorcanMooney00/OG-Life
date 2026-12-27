import type { Point } from '../geometry'
import type { Frame, Program, Renderer } from '../renderer'
import { endsOf } from './ends'
import { wallsSeen, type Side } from './fold'
import { Further } from './further'
import { lookIn } from './looks'
import { paintFor, paintWith, tone } from './paint'
import type { Painter, Plan } from './plan'
import { ROWS, shader } from './satin'
import { sectionsOf } from './sections'
import { divided, type Fields, SOFT, STILE, wainscot } from './wainscot'

/** A little darker than it looks, as what shines on it comes on top. */
const PAINT = tone('#ddd5c1', '#493d36')

/** The numbers of the fields that are there between two places, or partly. */
const numbers = ({ first, pitch }: Fields, from: number, to: number) => [
  Math.floor((from - first) / pitch),
  Math.ceil((to - first) / pitch),
]

/** The painted wood from the rail down to the floor, and the cornice under the ceiling. */
export class Panelling implements Painter {
  programs: Program[]
  private renderer: Renderer
  private further: Record<Side, Further>
  private sections: WebGLTexture
  private plan?: Plan
  /** What it was built for, and up to which field. */
  private built: Record<Side, string> = { books: '', board: '' }
  private to = 0

  constructor(renderer: Renderer) {
    this.renderer = renderer
    // Where the last field is there twice, both look the same.
    const further = (side: Side) =>
      new Further(renderer, 'panelling', side, (plan, from, to) => {
        const fields = divided(plan, side)
        return wainscot(plan, fields, numbers(fields, from, to))
      })
    this.further = { books: further('books'), board: further('board') }
    // The strips that its mouldings are made of are thin.
    this.programs = [paintFor(renderer, shader, '', true)]
    this.sections = sectionsOf(
      renderer.stage,
      ROWS.map((row) => ({ ...row, soft: SOFT })),
    )
  }

  arrange(plan: Plan) {
    this.plan = plan
    const [left, right] = endsOf(plan)
    const { built, renderer } = this
    const { k, wall, ceiling } = plan
    const books = divided(plan, 'books')
    const [from] = numbers(books, left, books.first)
    const board = divided(plan, 'board')
    const [, to] = numbers(board, board.first, right)
    const same = [k, wall, ceiling, ...Object.values(books)]
    const key = [from, ...same].join()
    if (key !== built.books) {
      built.books = key
      renderer.solid('panelling books', wainscot(plan, books, [from, 0]))
    }
    // What is there may go on further than it has to, if the board was wider before.
    if (same.join() === built.board && to <= this.to) return
    built.board = same.join()
    this.to = to
    renderer.solid('panelling board', wainscot(plan, board, [0, to]))
  }

  draw(frame: Frame, shift: Point) {
    const { plan, renderer, programs, sections } = this
    if (!plan) return
    const [program] = programs
    for (const side of wallsSeen(plan, frame, shift)) {
      const { made, draw } = paintWith(
        renderer,
        program,
        { frame, shift, plan, side },
        (gl, at) => {
          const { k, rail, floor, isDark } = plan
          const { first, pitch, low, high } = divided(plan, side)
          gl.uniform3fv(at('colour'), PAINT(isDark))
          gl.uniform4f(
            at('field'),
            ...([first + pitch / 2, (low + high) / 2] as const),
            ...([(pitch - STILE * k) / 2, (high - low) / 2] as const),
          )
          gl.uniform4f(at('measure'), pitch, rail, floor, k)
          gl.uniform1f(at('shining'), lookIn(plan).satin)
          gl.uniform1i(at('sections'), 1)
        },
      )
      made('paint')
      const { gl } = renderer.stage
      gl.activeTexture(gl.TEXTURE1)
      gl.bindTexture(gl.TEXTURE_2D_ARRAY, sections)
      draw(
        'panelling ' + side,
        ...this.further[side].inSight(plan, frame, shift),
      )
    }
  }
}
