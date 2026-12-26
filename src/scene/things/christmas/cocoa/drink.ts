import { place, STRIDE, type Point } from '../../../geometry'
import { add } from '../../shapes'
import { chance } from '../fir'
import { brown } from './colours'
import { RIM } from './mug'
import { around, skin, type Outline } from './skin'
import type { Stuff } from './stuff'

/** How wide it is up there. */
const WIDE = 32.4

/** Hot chocolate, with froth that rises over the rim. */
export function chocolate({ tones }: Stuff) {
  const rows = [1, 0.96, 0.86, 0.66, 0.36, 0]
  const columns = 36
  skin(
    tones,
    [columns, rows.length - 1],
    (u, row) => {
      const turn = u * Math.PI * 2
      const r = rows[row] * WIDE
      const bubbles = 0.5 * Math.sin(turn * 9 + row * 2) * (row % 5 ? 1 : 0)
      const y = RIM - 2 + 5.4 * (1 - rows[row] ** 4) + bubbles
      return around(turn, r, y)
    },
    (u, row) => [brown(0.45 + 0.55 * chance(u * columns, row)), row ? 1 : 0.6],
  )
}

type Sweet = {
  at: Point
  turn: number
  tilt: number
  lean: number
  size?: number
}
/** Those in the froth, and one on top. In front there is none, for the chocolate to be
 * seen. */
const sweets: Sweet[] = [
  { at: [-18, 95, 1], turn: 10, tilt: 10, lean: 14 },
  { at: [-1, 96, 6], turn: 38, tilt: 78, lean: 0, size: 1.04 },
  { at: [16, 95, -1], turn: 34, tilt: 6, lean: -16 },
  { at: [-10, 97, -15], turn: 0, tilt: 8, lean: 20 },
  { at: [7, 97, -13], turn: 60, tilt: 80, lean: 10 },
  { at: [-7, 107, -4], turn: 20, tilt: 30, lean: -16 },
]

/** Marshmallows, heaped on it. */
export function marshmallows({ white }: Stuff) {
  const [r, h] = [8.4, 6.6]
  const outline: Outline = [
    [0, -h * 0.94],
    [r * 0.58, -h],
    [r * 0.82, -h * 0.88],
    [r * 0.97, -h * 0.58],
    [r * 1.02, 0],
    [r * 0.97, h * 0.58],
    [r * 0.82, h * 0.88],
    [r * 0.58, h],
    [0, h * 0.94],
  ]
  for (const { at, turn, tilt, lean, size } of sweets) {
    const start = white.data.length
    add(white, (m) => m.lathe(outline, 0, 0, 0, 16), {
      to: place(at, size, turn, tilt, lean),
    })
    const { data } = white
    for (let i = start; i < data.length; i += STRIDE) {
      // Nothing was turned on a wheel here, so it has no rings either.
      data[i + 6] = data[i + 7] = 0.5
      const y = (data[i + 1] - RIM - 2) / 9
      data[i + 8] = 0.5 + 0.65 * Math.min(1, Math.max(0, y))
    }
  }
}
