import type { Patch } from '../patch'

type Pen = CanvasRenderingContext2D

/** How far round the scales go. They are open at the bottom. */
const LONG = 5.2

/** The dial with the light behind it, which is a little below the middle, and what is
 * printed on it. */
export function dial(pen: Pen, [x, y, w, h]: Patch) {
  const [cx, cy, r] = [x + w / 2, y + h / 2, w / 2]
  pen.save()
  pen.beginPath()
  pen.rect(x, y, w, h)
  pen.clip()
  const lit = pen.createRadialGradient(cx, cy + r * 0.25, 0, cx, cy, r * 1.02)
  lit.addColorStop(0, '#ffdf9c')
  lit.addColorStop(0.4, '#f7c573')
  lit.addColorStop(0.78, '#d8923f')
  lit.addColorStop(1, '#85481b')
  pen.fillStyle = lit
  pen.fillRect(x, y, w, h)
  pen.translate(cx, cy)
  pen.scale(r, r)
  // The band between the two scales lets less of it through.
  pen.strokeStyle = 'rgba(120,58,16,.3)'
  ring(pen, 0.69, 0.22)
  pen.strokeStyle = '#3d1d0c'
  ring(pen, 0.9, 0.024)
  ring(pen, 0.8, 0.024)
  ring(pen, 0.58, 0.024)
  lines(pen, 56, [0.8, 0.9], 0.026)
  lines(pen, 14, [0.72, 0.9], 0.036)
  lines(pen, 28, [0.51, 0.58], 0.026)
  // The hand goes all the way across.
  pen.rotate(0.62)
  pen.strokeStyle = '#7a1212'
  pen.lineWidth = 0.042
  pen.beginPath()
  pen.moveTo(0, -0.93)
  pen.lineTo(0, 0.93)
  pen.stroke()
  pen.restore()
}

function ring(pen: Pen, out: number, wide: number) {
  pen.lineWidth = wide
  pen.beginPath()
  pen.arc(0, 0, out, 0, Math.PI * 2)
  pen.stroke()
}

/** So many short lines around the dial, from one ring to another. */
function lines(
  pen: Pen,
  count: number,
  [from, to]: [number, number],
  wide: number,
) {
  pen.lineWidth = wide
  pen.beginPath()
  for (let i = 0; i <= count; i++) {
    // They get closer together towards the short waves.
    const a = ((i / count) ** 0.85 - 0.5) * LONG
    const [s, c] = [Math.sin(a), -Math.cos(a)]
    pen.moveTo(s * from, c * from)
    pen.lineTo(s * to, c * to)
  }
  pen.stroke()
}
