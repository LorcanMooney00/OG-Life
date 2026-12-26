/** How far out the middle of his face is. */
export const HEAD = 25.6
/** How far to either side it is painted, and from where to where, up. */
export const HALF = 1.47
export const [LOW, HIGH] = [200, 252]
/** Dots for each of his units. */
const SHARP = 4
/** Where the colours of his nose are, from its root to its tip and across the picture. They
 * are halfway down its left edge, which his hair hides. */
export const NOSE = [0.062, 0.012]

type Pen = CanvasRenderingContext2D

/** A soft line that is thickest in its middle, through three spots. */
function stroke(pen: Pen, line: number[], colour: string, thick: number) {
  const [x0, y0, x1, y1, x2, y2] = line
  pen.fillStyle = colour
  pen.beginPath()
  pen.moveTo(x0, y0)
  pen.quadraticCurveTo(x1, y1 + thick, x2, y2)
  pen.quadraticCurveTo(x1, y1 - thick, x0, y0)
  pen.fill()
}

function oval(
  pen: Pen,
  x: number,
  y: number,
  wide: number,
  high: number,
  colour: string,
) {
  pen.fillStyle = colour
  pen.beginPath()
  pen.ellipse(x, y, wide, high, 0, 0, Math.PI * 2)
  pen.fill()
}

/** An eye, its lid and the brow over it. `side` is -1 for the one on the left. */
function eye(pen: Pen, side: number) {
  const x = side * 9
  oval(pen, x, 233.6, 4.8, 4, '#f7f2e8')
  oval(pen, x - side * 0.3, 233.5, 3, 3.4, '#33241f')
  oval(pen, x - side * 0.3, 233.4, 1.9, 2.3, '#120c0c')
  oval(pen, x - side * 0.3 - 1.1, 234.9, 0.95, 0.95, '#ffffff')
  stroke(pen, [x - 5.3, 234.2, x, 241, x + 5.3, 234.2], '#4a2a1e', 0.75)
  stroke(
    pen,
    [x - 4, 230.6, x, 227.6, x + 4, 230.6],
    'rgba(150, 84, 60, .55)',
    0.35,
  )
  const out = x + side * 6.6
  stroke(pen, [x - side * 5.4, 241.2, x, 247.4, out, 240.4], '#f3efe8', 1.7)
}

/** His teeth in a small smile. */
function mouth(pen: Pen) {
  pen.beginPath()
  pen.moveTo(-8, 214.6)
  pen.lineTo(8, 214.6)
  pen.bezierCurveTo(7, 211.4, 3.4, 210.8, 0, 210.8)
  pen.bezierCurveTo(-3.4, 210.8, -7, 211.4, -8, 214.6)
  pen.lineTo(-8, 218)
  pen.lineTo(8, 218)
  pen.lineTo(8, 214.6)
  pen.fillStyle = '#f7efe0'
  pen.fill()
  pen.fillStyle = 'rgba(120, 72, 52, .42)'
  for (let x = -5.4; x < 6; x += 2.7) pen.fillRect(x - 0.2, 211.2, 0.4, 7)
  // His lip, which ends in his cheeks.
  stroke(pen, [-10.4, 216.6, 0, 204.6, 10.4, 216.6], '#a2362c', 0.8)
}

/** What is painted on it, for `art`. */
export function faceArt() {
  const canvas = document.createElement('canvas')
  const half = HALF * HEAD
  canvas.width = Math.round(2 * half * SHARP)
  canvas.height = (HIGH - LOW) * SHARP
  const pen = canvas.getContext('2d')!
  // In his own units from here on, up, and to both sides from the middle.
  pen.scale(SHARP, -SHARP)
  pen.translate(half, -HIGH)
  pen.fillStyle = '#eabb99'
  pen.fillRect(-half, LOW, 2 * half, HIGH - LOW)
  for (const side of [-1, 1]) {
    const cheek = pen.createRadialGradient(
      side * 14.5,
      224,
      0,
      side * 14.5,
      224,
      7.5,
    )
    for (const [far, much] of [
      [0, 0.6],
      [0.55, 0.42],
      [1, 0],
    ])
      cheek.addColorStop(far, `rgba(208, 72, 62, ${much})`)
    pen.fillStyle = cheek
    pen.fillRect(side * 14.5 - 8, 216, 16, 16)
    eye(pen, side)
  }
  mouth(pen)
  const nose = pen.createLinearGradient(-half, 0, -half + 6, 0)
  nose.addColorStop(0.1, '#dc7a62')
  nose.addColorStop(1, '#eabb99')
  pen.fillStyle = nose
  pen.fillRect(-half, 222, 7, 8)
  return canvas
}
