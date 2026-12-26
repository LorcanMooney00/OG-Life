import { Luck } from './luck'
import { shadesOf } from './paint'
import { pathThrough, trace, type Path, type Spot } from './path'

/** One stroke of the brush. */
export type Stroke = {
  /** What it goes through, how wide it is, and which paint is on the brush. */
  line: Spot[]
  wide: number
  paint: string
  /** From 0 for a brush full of paint to 1 for one that is almost dry. */
  dry?: number
}

/** How wide a line one hair leaves, in dots. */
const HAIR = 3.2

/** Paints as somebody does with a flat brush: every hair leaves a line of its own, starts
 * and ends a little sooner or later than the next, and runs out of paint. */
export class Brush extends Luck {
  private pen: CanvasRenderingContext2D

  constructor(pen: CanvasRenderingContext2D, seed: number) {
    super(seed)
    this.pen = pen
    pen.lineJoin = 'round'
  }

  /** Thin paint all over what is between these spots, to paint on. */
  wash(spots: Spot[], paint: string) {
    const { pen } = this
    pen.fillStyle = paint
    pen.beginPath()
    for (const [x, y] of spots) pen.lineTo(x, y)
    pen.fill()
  }

  stroke({ line, wide, paint, dry = 0.3 }: Stroke) {
    const { pen } = this
    const path = pathThrough(line)
    const [shadow, dark, dim, plain, pale, bright, light] = shadesOf(paint)
    // What most of the hairs leave together. It ends sooner than they do, and not straight
    // across.
    pen.lineCap = 'butt'
    pen.lineWidth = wide * 0.31
    pen.strokeStyle = plain
    pen.beginPath()
    for (const lane of [-0.29, 0, 0.29]) {
      const from = 0.04 + 0.1 * this.chance()
      const to = 0.92 - (0.16 + 0.4 * dry) * this.chance() - 0.2 * dry
      trace(pen, path, lane * wide, from, to)
    }
    pen.stroke()
    pen.lineWidth = HAIR
    for (const shade of [dark, dim, pale, bright]) {
      pen.strokeStyle = shade
      pen.beginPath()
      for (let i = 0; i < wide / 12; i++) this.hair(path, wide, dry)
      pen.stroke()
    }
    // The paint that is pushed aside stands up, and light catches its upper edge.
    pen.lineWidth = 1.3
    pen.globalAlpha = 0.55
    for (const [side, shade] of [
      [-0.5, light],
      [0.5, shadow],
    ] as const) {
      pen.strokeStyle = shade
      pen.beginPath()
      trace(pen, path, side * wide, 0.08, 0.9 - 0.5 * dry)
      pen.stroke()
    }
    pen.globalAlpha = 1
  }

  /** One hair, which now and then lifts off and touches again. */
  private hair(path: Path, wide: number, dry: number) {
    const { pen } = this
    const off = this.about(0.5)
    // At its sides there is less paint on a brush.
    const side = Math.abs(off) * 2
    const from = this.chance() * (0.08 + 0.09 * side)
    const to = 1 - this.chance() * (0.12 + 0.35 * dry * (0.4 + side))
    if (this.chance() > dry * 0.7) return trace(pen, path, off * wide, from, to)
    const gap = from + (to - from) * (0.35 + 0.5 * this.chance())
    trace(pen, path, off * wide, from, gap)
    const on = gap + 0.05 + 0.1 * this.chance()
    if (on < to) trace(pen, path, off * wide, on, to)
  }

  /** One short lick with the tip of a thin brush. */
  flick([x, y]: Spot, [dx, dy]: Spot, wide: number, paint: string) {
    const { pen } = this
    pen.lineCap = 'round'
    pen.lineWidth = wide
    pen.strokeStyle = this.one(shadesOf(paint).slice(1, -1))
    pen.beginPath()
    pen.moveTo(x, y)
    pen.quadraticCurveTo(x + dx * 0.25, y + dy * 0.6, x + dx, y + dy)
    pen.stroke()
  }

  /** A thick dab, not quite round, with a little more paint where it was begun. */
  dab([x, y]: Spot, round: number, paint: string) {
    const { pen } = this
    for (const [off, size, shade] of [
      [0.12, 1, 2],
      [0, 0.94, 3],
      [-0.22, 0.6, 5],
    ]) {
      pen.fillStyle = shadesOf(paint)[shade]
      pen.beginPath()
      const [px, py] = [x + off * round, y + off * round]
      const [wide, high] = [size * round * 1.06, size * round * 0.9]
      pen.ellipse(px, py, wide, high, -0.5, 0, Math.PI * 2)
      pen.fill()
    }
  }
}
