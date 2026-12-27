import { often } from './often'

type Pen = CanvasRenderingContext2D
export type Size = [wide: number, high: number]

/** Where the twine goes through it, from its middle and from its upper edge, as parts of how
 * wide and how high it is. */
const HOLE = { aside: 17 / 66.8, down: 3.6 / 29.6 }

/** What is written on it, as ink and nothing else. It was written letter by letter, so it is
 * darker where one runs into the next. */
export function written(pen: Pen, [wide, high]: Size) {
  const word = 'Overview'
  pen.font = '700 134px Kalam, cursive'
  pen.textAlign = 'left'
  const [long, room] = [pen.measureText(word).width, wide - 48]
  const narrow = Math.min(1, room / long)
  pen.save()
  pen.translate((wide - narrow * long) / 2, 0.665 * high)
  pen.scale(narrow, 1)
  pen.fillStyle = 'rgb(17 62 188 / .9)'
  const letters = [...word].map((letter, i): [string, number] => [
    letter,
    pen.measureText(word.slice(0, i)).width,
  ])
  for (const [letter, x] of letters) pen.fillText(letter, x, 0)
  // Ink gathers along the edges of a stroke.
  pen.globalCompositeOperation = 'source-atop'
  pen.strokeStyle = 'rgb(8 34 128 / .45)'
  pen.lineWidth = 3
  for (const [letter, x] of letters) pen.strokeText(letter, x, 0)
  pen.restore()

  // Underlined like the headings on the board, there and halfway back.
  pen.save()
  pen.strokeStyle = 'rgb(17 62 188 / .9)'
  pen.lineCap = 'round'
  const y = 0.8 * high
  for (const [thick, from, to, bend] of [
    [9, [0.15, y + 5], [0.86, y - 3], -9],
    [7, [0.86, y - 2], [0.5, y + 7], 6],
  ] as const) {
    pen.lineWidth = thick
    pen.beginPath()
    pen.moveTo(from[0] * wide, from[1])
    const middle = ((from[0] + to[0]) / 2) * wide
    pen.quadraticCurveTo(middle, y + bend, to[0] * wide, to[1])
    pen.stroke()
  }
  // The felt leaves a little less in streaks, and more where it rested.
  pen.globalCompositeOperation = 'source-atop'
  often(46, (n) => {
    const [x, top] = [n(1) * wide, (0.2 + 0.65 * n(2)) * high]
    pen.strokeStyle =
      n(3) < 0.6 ? 'rgb(70 120 240 / .2)' : 'rgb(8 30 122 / .26)'
    pen.lineWidth = 2 + 5 * n(4)
    pen.beginPath()
    pen.moveTo(x, top)
    pen.lineTo(x + 16 - 26 * n(5), top + 14 + 26 * n(6))
    pen.stroke()
  })
  pen.restore()
}

/** Thick cream card, with the fibres it was made of. */
export function card(pen: Pen, [wide, high]: Size) {
  pen.fillStyle = '#f4e6c6'
  pen.fillRect(0, 0, wide, high)
  // Pulp is never quite even.
  often(12, (n) => {
    const [x, y, r] = [n(1) * wide, n(2) * high, 50 + 90 * n(3)]
    const cloud = pen.createRadialGradient(x, y, 0, x, y, r)
    const tone = n(4) < 0.5 ? '255 250 236' : '196 152 92'
    cloud.addColorStop(0, `rgb(${tone} / .2)`)
    cloud.addColorStop(1, `rgb(${tone} / 0)`)
    pen.fillStyle = cloud
    pen.fillRect(x - r, y - r, 2 * r, 2 * r)
  })
  pen.lineCap = 'round'
  often(420, (n) => {
    const [x, y, turn] = [n(1) * wide, n(2) * high, n(3) * Math.PI]
    const long = 5 + 13 * n(4)
    pen.strokeStyle =
      n(5) < 0.5
        ? `rgb(134 92 44 / ${0.1 + 0.16 * n(6)})`
        : `rgb(255 253 244 / ${0.2 + 0.4 * n(6)})`
    pen.lineWidth = 1 + n(7)
    pen.beginPath()
    pen.moveTo(x, y)
    pen.quadraticCurveTo(
      x + long * Math.cos(turn),
      y + long * Math.sin(turn),
      x + 1.7 * long * Math.cos(turn + 0.3),
      y + 1.7 * long * Math.sin(turn + 0.3),
    )
    pen.stroke()
  })
  rim(pen, [wide, high])
  for (const side of [-1, 1])
    hole(pen, (0.5 + side * HOLE.aside) * wide, HOLE.down * high)
}

/** Its edges have gone soft, its corners most of all, and a fine line is printed inside. */
function rim(pen: Pen, [wide, high]: Size) {
  for (const [thick, colour] of [
    [22, 'rgb(170 118 58 / .1)'],
    [12, 'rgb(170 118 58 / .13)'],
    [4, 'rgb(255 250 236 / .5)'],
  ] as const) {
    pen.strokeStyle = colour
    pen.lineWidth = thick
    pen.strokeRect(0, 0, wide, high)
  }
  for (const [x, y] of [
    [0, 0],
    [wide, 0],
    [0, high],
    [wide, high],
  ]) {
    const soft = pen.createRadialGradient(x, y, 4, x, y, 44)
    soft.addColorStop(0, 'rgb(158 106 50 / .42)')
    soft.addColorStop(1, 'rgb(158 106 50 / 0)')
    pen.fillStyle = soft
    pen.fillRect(x - 44, y - 44, 88, 88)
  }
  pen.strokeStyle = 'rgb(126 90 48 / .75)'
  pen.lineWidth = 3
  pen.beginPath()
  pen.roundRect(15, 15, wide - 30, high - 30, 12)
  pen.stroke()
}

/** Punched, with a ring of stronger paper glued round it, for the twine not to tear it. */
function hole(pen: Pen, x: number, y: number) {
  const round = (r: number, colour: string, down = 0) => {
    pen.fillStyle = colour
    pen.beginPath()
    pen.arc(x, y + down, r, 0, 2 * Math.PI)
    pen.fill()
  }
  round(28.5, 'rgb(92 58 22 / .28)', 1.6)
  round(26.5, '#c79a5e')
  round(24.5, '#d8b07a')
  round(15, 'rgb(92 58 22 / .45)')
  round(12.5, '#2c1a0e')
}
