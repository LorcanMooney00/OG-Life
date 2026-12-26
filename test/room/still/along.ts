import { mean } from './dots'
import type { Look, Piece, Screen } from './scene'

/** How long a corner of the frame is, inside the board. In between are the rails. */
export const CORNER = 46
const PLACES = 9
/** How wide a piece is that stands for a place. */
const WIDE = 30

/** How light a row of the frame is at places that are as far from each other, from the left
 * corner of the board to the right one, next to where it is lightest. */
export function lightAlong(
  look: Look,
  { board }: Screen,
  { y, high, tilt }: { y: number; high: number; tilt: Piece['tilt'] },
) {
  const long = board[0] - 2 * CORNER
  const row = look({
    ...{ from: [CORNER, y], size: [long, high], tilt, dots: 1 },
    ...{ parts: ['brass', 'walnut'], without: 'pens', isPlain: true },
  })
  const light = Array.from({ length: PLACES }, (_, i) => {
    const x = Math.round((i / (PLACES - 1)) * (long - WIDE))
    const [r, g, b] = mean(row, [x, 0], [WIDE, high])
    return r + g + b
  })
  const most = Math.max(...light)
  return light.map((n) => n / most)
}
/** The same anywhere, from 0 at the left corner to 1 at the right one. */
export function lightAt(light: number[], t: number) {
  const at = Math.min(1, Math.max(0, t)) * (light.length - 1)
  const i = Math.min(light.length - 2, Math.floor(at))
  return light[i] + (light[i + 1] - light[i]) * (at - i)
}

/** What still.css lays over something that is as light as at its lightest place. */
export const shadeOf = (light: number[]) =>
  `linear-gradient(90deg, ${light.map((n) => `rgb(0 0 0 / ${+(1 - n).toFixed(3)})`).join(', ')})`
