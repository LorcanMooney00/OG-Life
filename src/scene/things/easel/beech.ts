import { Brush } from './painting/brush'

/** Old spots of paint, where the ledge is sawn from. */
const spots: [x: number, y: number, round: number, colour: string][] = [
  [168, 53, 2.6, '#48719f'],
  [177, 58, 1.7, '#48719f'],
  [214, 40, 1.8, '#c9604a'],
  [268, 55, 2.1, '#c9604a'],
  [330, 52, 2.4, '#d9983a'],
  [341, 57, 1.4, '#7d7fb2'],
]

/** Pale beech with its grain from left to right, its small dark flecks, and a little of
 * all that was painted on it. */
export function beech(
  pen: CanvasRenderingContext2D,
  [wide, high]: [wide: number, high: number],
) {
  pen.fillStyle = '#dcbd92'
  pen.fillRect(0, 0, wide, high)
  const brush = new Brush(pen, 5)
  for (let i = 0; i < 60; i++) {
    const [x, y] = [wide * brush.chance() - 60, high * brush.chance()]
    pen.strokeStyle = i % 3 ? 'rgba(166,116,66,.2)' : 'rgba(255,238,206,.35)'
    pen.lineWidth = 0.8 + 1.6 * brush.chance()
    pen.beginPath()
    pen.moveTo(x, y)
    pen.lineTo(x + 90 + 200 * brush.chance(), y + brush.about(2.5))
    pen.stroke()
  }
  pen.fillStyle = 'rgba(126,80,42,.3)'
  for (let i = 0; i < 300; i++)
    pen.fillRect(
      wide * brush.chance(),
      high * brush.chance(),
      2 + 5 * brush.chance(),
      1,
    )
  for (const [x, y, round, colour] of spots) brush.dab([x, y], round, colour)
}
