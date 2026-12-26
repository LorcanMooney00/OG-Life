import { Mesh, type Point } from '../geometry'
import type { Frame, Program, Renderer } from '../renderer'
import { paintFor, paintWith, tone } from '../room/paint'
import type { Painter, Plan } from '../room/plan'
import { brass } from './brass'
import { enamel } from './enamel'
import { edgeOf } from './frame'
import { bindLying } from './lying'
import { drawnApart, made } from './made'
import { IN } from './shapes'
import { walnut } from './walnut'

const ENAMEL = tone('#f1efe8', '#111315')
/** How much the gloss of the enamel shows, and the most it adds: by day, and in the
 * evening. */
const GLOSS = [
  [0.03, 0.05],
  [0.008, 0.01],
] as const

/**
 * The board itself, without what is written on it, which is the page: white enamel in a
 * frame of the bookcase's walnut, with corners and a fine edge of brass, and a ledge
 * under it.
 */
export class Whiteboard implements Painter {
  /** What is in front goes first: the brass, the walnut, and the enamel. */
  programs: Program[]
  private renderer: Renderer
  private plan?: Plan
  private parts = made()

  constructor(renderer: Renderer) {
    this.renderer = renderer
    this.programs = [brass, walnut, enamel].map((main) =>
      paintFor(renderer, main),
    )
  }

  arrange(plan: Plan) {
    this.plan = plan
    const { renderer, parts } = this
    const { left, right, top, foot, front } = plan.board
    renderer.solid('board-brass', drawnApart(parts.brass, plan))
    renderer.solid('board-walnut', drawnApart(parts.walnut, plan))
    renderer.solid(
      'board-enamel',
      new Mesh().sheet(left + IN, foot + IN, right - IN, top - IN, front, 1),
    )
  }

  draw(frame: Frame, shift: Point) {
    const { plan, renderer, programs } = this
    if (!plan) return
    const { left, foot, right, top } = edgeOf(plan.board)
    for (const [i, name] of (
      ['brass', 'walnut', 'enamel'] as const
    ).entries()) {
      const program = programs[i]
      const { gl, at, made, draw } = paintWith(renderer, program, {
        ...{ frame, shift, plan },
      })
      if (name !== 'brass') made(name)
      renderer.stage.texture(program, 1, 'noises', renderer.noises)
      gl.uniform4f(at('edge'), left, foot, right, top)
      gl.uniform1f(at('front'), plan.board.front)
      if (name === 'walnut') bindLying(gl, program, plan)
      if (name === 'enamel') {
        gl.uniform3fv(at('colour'), ENAMEL(plan.isDark))
        gl.uniform2fv(at('bright'), GLOSS[+plan.isDark])
        gl.uniform1f(at('even'), plan.isDark ? 0 : 1)
      }
      draw('board-' + name)
    }
  }
}
