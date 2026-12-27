import type { Size } from './card'
import { often } from './often'

/** Jute. It runs from left to right, and once round it is from the top down. Its fibres are
 * spun, so they go round it a little as they go along, and they come back in at the top. How
 * its strands are laid is for its shape to show. */
export function twine(pen: CanvasRenderingContext2D, [wide, high]: Size) {
  pen.fillStyle = '#c29c64'
  pen.fillRect(0, 0, wide, high)
  // Some lengths of it are darker than others.
  often(9, (n) => {
    const [x, long] = [n(1) * wide, 20 + 30 * n(2)]
    const tone = n(3) < 0.5 ? '112 74 32' : '246 218 164'
    const soft = pen.createLinearGradient(x - long, 0, x + long, 0)
    soft.addColorStop(0, `rgb(${tone} / 0)`)
    soft.addColorStop(0.5, `rgb(${tone} / .3)`)
    soft.addColorStop(1, `rgb(${tone} / 0)`)
    pen.fillStyle = soft
    pen.fillRect(x - long, 0, 2 * long, high)
  })
  often(170, (n) => {
    const [x, y, long] = [n(1) * wide - 20, n(2) * high, 18 + 34 * n(3)]
    pen.strokeStyle =
      n(4) < 0.55
        ? `rgb(84 50 18 / ${0.2 + 0.35 * n(5)})`
        : `rgb(255 236 196 / ${0.2 + 0.4 * n(5)})`
    pen.lineWidth = 1 + 2 * n(6)
    pen.beginPath()
    pen.moveTo(x, y)
    pen.lineTo(x + long, y + 0.45 * long)
    pen.stroke()
  })
}
