import type { Point } from '../../../geometry'
import { curve } from '../../shapes'
import { GLAZED, wideAt, wobble } from './mug'
import { skin } from './skin'
import type { Stuff } from './stuff'

/** How high it is pressed on to the mug, at its upper and at its lower end. */
const [UPPER, LOWER] = [60, 20]
/** From one end to the other, a little off the wall at both. */
const line = curve(
  [
    [-39.4, 62, 0],
    [-47.4, 64, 0],
    [-55.4, 59.6, 0],
    [-59, 49.6, 0],
    [-56.6, 37.4, 0],
    [-49.6, 27.4, 0],
    [-41, 21.6, 0],
  ],
  3,
)
/** How the clay is wiped out on to the wall there: how far off it each row is, and half as
 * high and as wide as it is. The first of them is in the wall already. */
const wiped = [
  [-1.4, 6.8, 9.8],
  [0.5, 5.4, 8.4],
  [1.8, 4.2, 7.4],
]
const ROWS = line.length + 2 * wiped.length

/** The handle, which is on the left: a strap of clay that is thinner in the middle. */
export function handle({ stone }: Stuff) {
  const onWall = (i: number, high: number, c: number, s: number): Point => {
    const [off, tall, wide] = wiped[i]
    const y = high + tall * c
    const r = (wideAt(y) + GLAZED) * wobble(-Math.PI / 2) + off
    return [-Math.sqrt(r * r - (s * wide) ** 2), y, s * wide]
  }
  const at = (u: number, row: number): Point => {
    const [c, s] = [Math.cos(u * Math.PI * 2), -Math.sin(u * Math.PI * 2)]
    if (row < wiped.length) return onWall(row, UPPER, c, s)
    if (row >= ROWS - wiped.length) return onWall(ROWS - 1 - row, LOWER, -c, s)
    const i = row - wiped.length
    const [a, b] = [line[Math.max(0, i - 1)], line[i + 1] ?? line[i]]
    const long = Math.hypot(b[0] - a[0], b[1] - a[1])
    // Its outer side is away from the mug.
    const [p, q] = [(b[1] - a[1]) / long, (a[0] - b[0]) / long]
    const [x, y] = line[i]
    const t = i / (line.length - 1)
    const thick = 3.1 + 0.7 * (2 * t - 1) ** 2
    return [x + p * c * thick, y + q * c * thick, s * (6.8 - 1.4 * t)]
  }
  skin(stone, [12, ROWS - 1], at, (u, row) => {
    // Its inner side sees more of the mug than of the lamp, and most of all at its ends.
    const near = Math.min(1, (Math.min(row, ROWS - 1 - row) + 1) / 5)
    return [0.5, (0.78 + 0.22 * Math.cos(u * Math.PI * 2)) * (0.6 + 0.4 * near)]
  })
}
