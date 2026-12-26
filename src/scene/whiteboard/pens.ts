import type { Point } from '../geometry'
import type { Frame, Picture, Program, Renderer } from '../renderer'
import { paintFor, paintWith } from '../room/paint'
import type { Painter, Plan } from '../room/plan'
import { LEDGE } from './ledge'
import { beech, COLOURS } from './pens/beech'
import { feltArt } from './pens/felt'
import { labelArt } from './pens/label'
import { laidOn, makeThings, type Things } from './pens/laid'
import { pen, tonesFor } from './pens/plastic'

/** What lies on the ledge of the board: a pen under what is written with it. */
export class Pens implements Painter {
  programs: Program[]
  private renderer: Renderer
  private plan?: Plan
  private art?: Record<'label' | 'felt', Picture>
  private made?: Things

  constructor(renderer: Renderer) {
    this.renderer = renderer
    this.programs = [pen, beech].map((main) => paintFor(renderer, main))
  }

  arrange(plan: Plan) {
    const { renderer } = this
    this.plan = plan
    // Once, while the bookcase is still on its way.
    this.art ??= {
      label: renderer.picture(labelArt()),
      felt: renderer.picture(feltArt()),
    }
    const { pens, eraser } = laidOn(plan, (this.made ??= makeThings()))
    renderer.solid('pens', pens)
    renderer.solid('eraser', eraser)
  }

  draw(frame: Frame, shift: Point) {
    const { plan, renderer, programs, art } = this
    if (!plan || !art) return
    const { isDark, board } = plan
    const paint = (program: Program) => {
      const ready = paintWith(renderer, program, { frame, shift, plan })
      ready.gl.uniform1f(ready.at('ledge'), board.foot + LEDGE.top)
      return ready
    }
    const [forPens, forEraser] = programs
    const { gl, at, draw } = paint(forPens)
    renderer.stage.texture(forPens, 0, 'label', art.label.texture)
    gl.uniform4fv(at('tones'), tonesFor(isDark))
    draw('pens')
    const other = paint(forEraser)
    other.made('walnut')
    renderer.stage.texture(forEraser, 1, 'felt', art.felt.texture)
    for (const [name, colour] of Object.entries(COLOURS))
      gl.uniform3fv(other.at(name), colour(isDark))
    other.draw('eraser')
  }
}
