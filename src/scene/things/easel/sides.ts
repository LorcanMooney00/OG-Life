import { Brush } from './painting/brush'

/** What went over the right edge of the canvas, from its upper end down: the paints that
 * the painting has there. */
const over = [
  ...['#5668a4', '#6573ad', '#8c83b3', '#c08f9f', '#dd9b90', '#c78d8c'],
  ...['#555e8b', '#7f93ba', '#dfab7a', '#5f5840', '#474a38', '#3c4136'],
]

/** Bare canvas, but for the paint that went over its edge, and a fold at each end. */
export function sides(
  pen: CanvasRenderingContext2D,
  [wide, high]: [wide: number, high: number],
) {
  pen.fillStyle = '#d5c6a8'
  pen.fillRect(0, 0, wide, high)
  const brush = new Brush(pen, 9)
  const step = wide / over.length
  over.forEach((colour, i) => {
    const x = (i + 0.5) * step
    brush.stroke({
      line: [
        [x + brush.about(3), -4],
        [x + brush.about(5), high * (0.3 + 0.4 * brush.chance())],
      ],
      wide: step * 1.4,
      paint: colour,
      dry: 0.8,
    })
  })
  for (const [from, to] of [
    [0, 26],
    [wide, wide - 26],
  ])
    for (const [off, tone] of [
      [0, 'rgba(60,36,20,.5)'],
      [Math.sign(to - from) * -2, 'rgba(255,246,224,.2)'],
    ] as const) {
      pen.strokeStyle = tone
      pen.lineWidth = 2
      pen.beginPath()
      pen.moveTo(from + off, 0)
      pen.lineTo(to + off, high)
      pen.stroke()
    }
}
