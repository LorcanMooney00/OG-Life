import type { Size } from './card'
import { often } from './often'

type Pen = CanvasRenderingContext2D

/** How many ridges the cap is held by. */
export const RIDGES = 16
/** Those reach from here to there along the cap. */
const HELD = [0.1, 0.46] as const

/** White plastic, with its end in the colour of the ink, two bands under the cap as on the
 * pens at the board, and its print. That is laid out for the label of the jar, which hides
 * the middle of it: over that one reads what it is, and under it there is its tip with a
 * line that it drew. `turn` is how far round the pen all that is. */
export function body(
  pen: Pen,
  [wide, high]: Size,
  { colour, turn }: { colour: string; turn: number },
) {
  pen.fillStyle = '#f1efe9'
  pen.fillRect(0, 0, wide, high)
  // The felt with the ink in it shows through a little, up to the cap.
  const felt = pen.createLinearGradient(0, 0, wide, 0)
  for (const [at, much] of [
    [0.05, 0],
    [0.09, 1],
    [0.9, 1],
    [0.97, 0],
  ])
    felt.addColorStop(at, `rgb(112 116 128 / ${0.09 * much})`)
  pen.fillStyle = felt
  pen.fillRect(0, 0, wide, high)

  pen.fillStyle = colour
  for (const [from, to] of [
    [0, 0.05],
    [0.795, 0.81],
    [0.83, 0.935],
  ])
    pen.fillRect(from * wide, 0, (to - from) * wide, high)
  // Its end is a plug, with a fine gap round it.
  pen.fillStyle = 'rgb(30 24 20 / .5)'
  pen.fillRect(0.05 * wide, 0, 1.6, high)
  pen.fillStyle = 'rgb(255 255 255 / .8)'
  pen.fillRect(0.05 * wide + 1.6, 0, 1.6, high)

  // On both sides of it, and what goes over the edge comes in again at the other one.
  for (const at of [-1, -0.5, 0, 0.5, 1]) {
    pen.save()
    pen.translate(0, (at + turn) * high)
    print(pen, wide, colour)
    pen.restore()
  }
}

/** Along the middle of where it is drawn. */
function print(pen: Pen, wide: number, colour: string) {
  pen.fillStyle = pen.strokeStyle = colour
  pen.textAlign = 'left'
  pen.textBaseline = 'middle'
  pen.font = '700 33px "Source Sans 3", sans-serif'
  pen.fillText('BOARD', 0.25 * wide, 0, 0.2 * wide)
  pen.fillText('MARKER', 0.53 * wide, 0, 0.23 * wide)
  pen.textBaseline = 'alphabetic'
  pen.fillRect(0.25 * wide, 16, 0.51 * wide, 3)
  // The line, and the round tip that it comes from.
  const [x, tip] = [0.071 * wide, 0.122 * wide]
  pen.lineCap = 'round'
  pen.lineWidth = 5
  pen.beginPath()
  pen.moveTo(x, 3)
  pen.bezierCurveTo(x + 8, -12, x + 13, 12, tip - 5, 0)
  pen.stroke()
  pen.beginPath()
  for (const [along, aside] of [
    [0, 3.5],
    [4, 4],
    [8, 10],
    [20, 10],
    [20, -10],
    [8, -10],
    [4, -4],
    [0, -3.5],
  ])
    pen.lineTo(tip + along, aside)
  pen.fill()
}

/** Its colour goes all the way through. Where the plastic is thin it lets some light through
 * and is paler, and so are the edges that hands and pockets have rubbed. */
export function cap(pen: Pen, [wide, high]: Size, colour: string) {
  pen.fillStyle = colour
  pen.fillRect(0, 0, wide, high)
  const deep = pen.createLinearGradient(0, 0, wide, 0)
  for (const [at, tone] of [
    [0, 'rgb(255 255 255 / .16)'],
    [0.05, 'rgb(255 255 255 / .05)'],
    [0.1, 'rgb(0 0 0 / .1)'],
    [0.5, 'rgb(0 0 0 / .14)'],
    [0.6, 'rgb(0 0 0 / 0)'],
    [0.84, 'rgb(255 255 255 / .1)'],
    [1, 'rgb(255 255 255 / .02)'],
  ] as const)
    deep.addColorStop(at, tone)
  pen.fillStyle = deep
  pen.fillRect(0, 0, wide, high)

  const [from, to] = [HELD[0] * wide, HELD[1] * wide]
  for (let i = 0; i < RIDGES; i++) {
    const top = (i / RIDGES) * high
    pen.fillStyle = 'rgb(0 0 0 / .24)'
    pen.fillRect(from, top, to - from, 2.2)
    pen.fillStyle = 'rgb(255 255 255 / .16)'
    pen.fillRect(from, top + 2.4, to - from, 1.6)
  }
  // The groove over its mouth.
  pen.fillStyle = 'rgb(0 0 0 / .32)'
  pen.fillRect(0.085 * wide, 0, 2.6, high)

  // The two halves of the mould met here.
  for (const at of [0.4, 0.9]) {
    pen.fillStyle = 'rgb(255 255 255 / .26)'
    pen.fillRect(to + 3, at * high, wide - to, 1.4)
    pen.fillStyle = 'rgb(0 0 0 / .2)'
    pen.fillRect(to + 3, at * high + 1.2, wide - to, 1)
  }
  // Rubbed, here more and there less.
  often(26, (n) => {
    const edge = [0.022, 0.475, 0.9][Math.floor(n(1) * 3)]
    pen.fillStyle = `rgb(255 255 255 / ${0.06 + 0.1 * n(2)})`
    const long = (0.08 + 0.2 * n(3)) * high
    pen.fillRect(
      edge * wide - 1,
      n(4) * high - long / 2,
      1.5 + 1.5 * n(5),
      long,
    )
  })
}
