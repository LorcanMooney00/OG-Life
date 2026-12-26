import { beach } from './painting/beach'
import { Brush } from './painting/brush'
import { sea } from './painting/coast'
import { dune } from './painting/dune'
import { sky } from './painting/sky'

/** The first thin paint for the sky and the sea, down to where each ends. It shows here and
 * there between the strokes that come later. */
const under: [to: number, paint: string][] = [
  [53, '#6a74ac'],
  [105, '#9786b0'],
  [153, '#c98d92'],
  [195, '#dd9468'],
  [226, '#eda766'],
  [255, '#6482ae'],
  [384, '#456c9b'],
]

/** A coast at dusk: what is far away first, and paint on paint until the grass in front.
 * It is made for 512 by 384 dots. */
export function painting(pen: CanvasRenderingContext2D) {
  const brush = new Brush(pen, 77)
  let from = 0
  for (const [to, paint] of under) {
    brush.wash(
      [
        [0, from],
        [512, from],
        [512, to],
        [0, to],
      ],
      paint,
    )
    from = to
  }
  sky(brush)
  sea(brush)
  beach(brush)
  dune(brush)
}
