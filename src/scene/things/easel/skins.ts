import { Brush } from './painting/brush'

/** What is in each tube. */
const paints = ['#a02c40', '#31528a', '#cf943a']

/** The three tubes of paint, flat and side by side: a band in the colour of what is in
 * them, no words, and bare tin at the end that is rolled up. */
export function skins(
  pen: CanvasRenderingContext2D,
  [wide, high]: [wide: number, high: number],
) {
  const brush = new Brush(pen, 31)
  const long = wide / paints.length
  paints.forEach((paint, i) => {
    const x = i * long
    const fill = (from: number, to: number, colour: string) => {
      pen.fillStyle = colour
      pen.fillRect(x + from * long, 0, (to - from) * long, high)
    }
    fill(0, 0.84, '#ece2cd')
    fill(0.12, 0.44, paint)
    fill(0.48, 0.5, paint)
    fill(0.84, 1, '#b9b3a6')
    // It creases where it is pressed, and more towards its end.
    for (let n = 0; n < 16; n++) {
      const at = x + (0.42 + 0.56 * brush.chance() ** 0.7) * long
      const [top, lean] = [high * brush.chance(), brush.about(14)]
      for (const [off, tone] of [
        [0, 'rgba(40,24,16,.3)'],
        [1.6, 'rgba(255,250,238,.45)'],
      ] as const) {
        pen.strokeStyle = tone
        pen.lineWidth = 1.5
        pen.beginPath()
        pen.moveTo(at + off, top)
        pen.lineTo(at + off + lean, top + 8 + 16 * brush.chance())
        pen.stroke()
      }
    }
    // And there is some paint on it, from the fingers of whoever used it.
    for (let n = 0; n < 4; n++)
      brush.flick(
        [x + (0.04 + 0.7 * brush.chance()) * long, high * brush.chance()],
        [brush.about(9), brush.about(7)],
        3 + 3 * brush.chance(),
        paint,
      )
  })
}
