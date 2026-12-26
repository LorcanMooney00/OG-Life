import { Mesh, place, STRIDE, type Point } from '../geometry'
import type { Frame, Picture, Program, Renderer } from '../renderer'
import { paintFor, paintWith, tone } from '../room/paint'
import type { Painter, Plan } from '../room/plan'
import { move } from '../things/shapes'
import { LEDGE } from './ledge'
import { lyingOn, type Name } from './lying'
import { beech, COLOURS } from './pens/beech'
import { cap, CAP } from './pens/cap'
import { eraser } from './pens/eraser'
import { feltArt } from './pens/felt'
import { labelArt } from './pens/label'
import { BARE, LONG, marker } from './pens/marker'
import { pen, tonesFor } from './pens/plastic'

const PAPER = tone('#f3efe4', '#e6dfd0')
const PRINT = tone('#24282b', '#24282b')

/** Each of them lying along x with its middle at 0, and how far its print has rolled up,
 * in degrees. */
const things: Record<
  Name,
  { make: () => Mesh; long: number; rolled?: number }
> = {
  blue: { make: () => marker('blue'), long: BARE, rolled: 4 },
  cap: { make: () => alone('blue', 0.2), long: CAP },
  green: { make: () => marker('green', 0.17), long: LONG, rolled: 10 },
  red: { make: () => marker('red', 0.3), long: LONG, rolled: 160 },
  eraser: { make: eraser, long: 0 },
  black: { make: () => marker('black', 0.26), long: LONG, rolled: -8 },
}

function alone(ink: 'blue', turn: number) {
  const mesh = new Mesh()
  cap(mesh, ink, { at: 0, turn, isHollow: true })
  return mesh
}

/** What lies on the ledge of the board: a pen under what is written with it. */
export class Pens implements Painter {
  programs: Program[]
  private renderer: Renderer
  private plan?: Plan
  private art?: Record<'walnut' | 'felt' | 'label', Picture>
  private made?: Record<Name, Mesh>

  constructor(renderer: Renderer) {
    this.renderer = renderer
    this.programs = [pen, beech].map((main) => paintFor(renderer, main))
  }

  load(walnut: Picture) {
    const { renderer } = this
    this.art = {
      walnut,
      felt: renderer.picture(feltArt()),
      label: renderer.picture(labelArt()),
    }
    this.made = Object.fromEntries(
      Object.entries(things).map(([name, { make }]) => [name, make()]),
    ) as Record<Name, Mesh>
    return Promise.resolve()
  }

  arrange(plan: Plan) {
    this.plan = plan
    const { foot, front } = plan.board
    const [pens, block] = [new Mesh(), new Mesh()]
    for (const { name, x, z, turn, thick, wider } of lyingOn(plan)) {
      const all = name === 'eraser' ? block : pens
      const { long, rolled = 0 } = things[name]
      const { data, corners } = this.made![name]
      const start = all.data.length
      const first = start / STRIDE
      for (const n of data) all.data.push(n)
      for (const n of corners) all.corners.push(n + first)
      if (long) {
        for (let i = start; i < all.data.length; i += STRIDE)
          all.data[i] -= long / 2
        const lean = (Math.atan(wider) * 180) / Math.PI
        move(all.data, start, place([0, thick, 0], 1, 0, -rolled, lean))
      }
      move(all.data, start, place([x, foot + LEDGE.top, front + z], 1, turn))
    }
    this.renderer.solid('pens', pens)
    this.renderer.solid('eraser', block)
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
    renderer.stage.texture(forPens, 0, 'art', art.label.texture)
    gl.uniform4fv(at('tones'), tonesFor(isDark))
    gl.uniform3fv(at('paper'), PAPER(isDark))
    gl.uniform3fv(at('print'), PRINT(isDark))
    draw('pens')
    const other = paint(forEraser)
    renderer.stage.texture(forEraser, 0, 'walnut', art.walnut.texture)
    renderer.stage.texture(forEraser, 1, 'felt', art.felt.texture)
    for (const [name, colour] of Object.entries(COLOURS))
      gl.uniform3fv(other.at(name), colour(isDark))
    other.draw('eraser')
  }
}
