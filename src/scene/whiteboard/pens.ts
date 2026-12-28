import type { Point } from '../geometry'
import type { Frame } from '../stage'
import type { Picture } from '../item'
import type { Program } from '../program'
import type { Renderer } from '../renderer'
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
    const paint = (program: Program) =>
      paintWith(
        renderer,
        program,
        { frame, shift, plan, side: 'board' },
        (gl, at) => {
          gl.uniform1f(at('ledge'), board.foot + LEDGE.top)
          if (program === forPens) gl.uniform4fv(at('tones'), tonesFor(isDark))
          else
            for (const [name, colour] of Object.entries(COLOURS))
              gl.uniform3fv(at(name), colour(isDark))
        },
      )
    const [forPens, forEraser] = programs
    const pens = paint(forPens)
    renderer.stage.texture(forPens, 0, 'label', art.label.texture)
    pens.draw('pens')
    const eraser = paint(forEraser)
    eraser.made('walnut')
    renderer.stage.texture(forEraser, 1, 'felt', art.felt.texture)
    eraser.draw('eraser')
  }
}
