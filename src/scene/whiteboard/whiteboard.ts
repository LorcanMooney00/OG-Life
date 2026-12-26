import { Mesh, type Point } from '../geometry'
import type { Frame, Picture, Program, Renderer } from '../renderer'
import { paintFor, paintWith, tone } from '../room/paint'
import type { Painter, Plan } from '../room/plan'
import { brass } from './brass'
import { enamel } from './enamel'
import { edgeOf, frame, strip } from './frame'
import { bindLying } from './lying'
import { ledge, ledgeEnds } from './rail'
import { IN } from './shapes'
import { sleeves } from './sleeves'
import { walnut } from './walnut'

const ENAMEL = tone('#eeede8', '#111214')
/** How much the gloss of the enamel shows, by day and in the evening. */
const GLOSS = [0.03, 0.009]

/**
 * The board itself, without what is written on it, which is the page: white enamel in a
 * frame of the bookcase's walnut, with corners and a fine edge of brass, and a ledge
 * under it.
 */
export class Whiteboard implements Painter {
  programs: Program[]
  private renderer: Renderer
  private plan?: Plan
  private wood?: Picture

  constructor(renderer: Renderer) {
    this.renderer = renderer
    this.programs = [brass, walnut, enamel].map((main) =>
      paintFor(renderer, main),
    )
  }

  load(wood: Picture) {
    this.wood = wood
    return Promise.resolve()
  }

  arrange(plan: Plan) {
    this.plan = plan
    const { renderer } = this
    const { left, right, top, foot, front } = plan.board
    const metal = new Mesh()
    strip(metal, plan)
    sleeves(metal, plan)
    ledgeEnds(metal, plan)
    renderer.solid('board-brass', metal)
    const wood = new Mesh()
    frame(wood, plan)
    ledge(wood, plan)
    renderer.solid('board-walnut', wood)
    renderer.solid(
      'board-enamel',
      new Mesh().sheet(left + IN, foot + IN, right - IN, top - IN, front, 1),
    )
  }

  draw(frame: Frame, shift: Point) {
    const { plan, renderer, programs, wood } = this
    if (!plan || !wood) return
    const { stage, noises } = renderer
    const { left, foot, right, top } = edgeOf(plan.board)
    // What is in front goes first.
    for (const [i, name] of ['brass', 'walnut', 'enamel'].entries()) {
      const program = programs[i]
      const { gl, at, draw } = paintWith(renderer, program, {
        ...{ frame, shift, plan },
      })
      stage.texture(program, 0, 'noises', noises)
      gl.uniform4f(at('edge'), left, foot, right, top)
      gl.uniform1f(at('front'), plan.board.front)
      if (name === 'walnut') {
        stage.texture(program, 1, 'walnut', wood.texture)
        bindLying(gl, program, plan)
      }
      if (name === 'enamel') {
        gl.uniform3fv(at('colour'), ENAMEL(plan.isDark))
        gl.uniform1f(at('bright'), GLOSS[+plan.isDark])
      }
      draw('board-' + name)
    }
  }
}
