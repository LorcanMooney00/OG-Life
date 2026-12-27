import { Mesh, type Point } from '../geometry'
import type { Frame, Program, Renderer } from '../renderer'
import { lines, net } from '../room/net'
import { paintFor, paintWith, tone } from '../room/paint'
import type { Painter, Plan } from '../room/plan'
import { bindBehind } from './behind'
import { brass } from './brass'
import { enamel, enamelSpread } from './enamel'
import { edgeOf } from './frame'
import { bindLying } from './lying'
import { drawnApart, made } from './made'
import { IN } from './shapes'
import { walnut } from './walnut'

const ENAMEL = tone('#eeede8', '#121417')
/** How many parts the net of the enamel has, across and up. */
const PARTS = [20, 10]
/** How the wall, the thin line of brass, the enamel, the wall in the shadow under the
 * ledge, and the wood of the frame look on the whole, for what is right beside them. */
const WALL = tone('#cdb99e', '#42382f')
const LINE = tone('#ae8549', '#6a4d25')
const UNDER = tone('#7f6548', '#130d09')
const WOOD = tone('#855c42', '#613b21')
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
    this.programs = [
      ...[brass, walnut].map((main) => paintFor(renderer, main)),
      paintFor(renderer, enamel, enamelSpread),
    ]
  }

  arrange(plan: Plan) {
    this.plan = plan
    const { renderer, parts } = this
    const { left, right, top, foot, front } = plan.board
    renderer.solid('board-brass', drawnApart(parts.brass, plan))
    renderer.solid('board-walnut', drawnApart(parts.walnut, plan))
    const across = lines([left + IN, PARTS[0]], [right - IN])
    const up = lines([foot + IN, PARTS[1]], [top - IN])
    renderer.solid('board-enamel', net(new Mesh(), across, up, front))
  }

  draw(frame: Frame, shift: Point) {
    const { plan, renderer, programs } = this
    if (!plan) return
    const picture = { frame, shift, plan, side: 'board' as const }
    for (const [i, name] of (
      ['brass', 'walnut', 'enamel'] as const
    ).entries()) {
      const program = programs[i]
      const { made, draw } = paintWith(renderer, program, picture, (gl, at) => {
        const { board, isDark } = plan
        const { left, foot, right, top } = edgeOf(board)
        gl.uniform4f(at('edge'), left, foot, right, top)
        gl.uniform1f(at('front'), board.front)
        gl.uniform3fv(
          at('beside_'),
          [WALL, LINE, ENAMEL, UNDER, WOOD].flatMap((one) => one(isDark)),
        )
        if (name === 'walnut') bindLying(gl, program, plan)
        if (name !== 'enamel') return bindBehind(gl, program, plan)
        gl.uniform3fv(at('colour'), ENAMEL(isDark))
        gl.uniform2fv(at('bright'), GLOSS[+isDark])
      })
      if (name !== 'brass') made(name)
      if (name === 'enamel')
        renderer.inked?.show(program, plan.board, plan.isDark)
      renderer.stage.texture(program, 1, 'noises', renderer.noises)
      draw('board-' + name)
    }
  }
}
