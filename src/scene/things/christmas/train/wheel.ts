import { place, type Point } from '../../../geometry'
import { spun } from './brass'
import type { Stuff } from './stuff'
import { turned, type Outline } from './wood'
import { round, rubbed } from './worn'

/** How thick each of them is. */
const THICK = 6

type Kind = { radius: number; way: 1 | -1; seed: number }

/** One wheel at the end of its axle, on the side of the train that `way` says. */
export function wheel(
  { red, bare, brass }: Stuff,
  [x, y, z]: Point,
  { radius: r, way, seed }: Kind,
) {
  const to = place([x, y, z], 1, 0, way * 90)
  // Little light gets in behind it.
  const open = ([, high]: Point) => 0.3 + 0.7 * Math.min(1, high / 4)
  const piece = { to, from: seed * 0.31 }
  const tread: Outline = [
    [r, 0],
    [r, THICK - 1],
    [r - 1, THICK],
  ]
  if (way < 0) {
    // On the far side there is only the lower part of it to be seen.
    turned(red, [...tread, [0, THICK]], { ...piece, open, steps: 14 })
    return
  }
  const steps = Math.round(r * 1.1 + 9)
  turned(red, [...tread, [0.75 * r, THICK]], { ...piece, open, steps })
  // Hollowed out between its rim and its hub.
  const low = THICK - 0.13 * r
  const hollow: Outline = [
    [0.69 * r, THICK - 0.1],
    [0.64 * r, low],
    [0.36 * r, low],
    [0.31 * r, THICK + 0.6],
    [0.24 * r, THICK + 1.5],
    [0, THICK + 1.5],
  ]
  turned(red, hollow, {
    ...{ ...piece, steps: 20 },
    open: ([a, , b]) => 0.45 + 1.4 * Math.abs(Math.hypot(a, b) / r - 0.5),
  })
  const line: Outline = [
    [0.765 * r, THICK - 0.1],
    [0.725 * r, THICK + 0.6],
    [0.68 * r, THICK - 0.2],
  ]
  spun(brass, line, { to, steps })
  const pin: Outline = [
    [0.17 * r, THICK + 1.4],
    [0.17 * r, THICK + 2.3],
    [0.1 * r, THICK + 3.3],
    [0, THICK + 3.6],
  ]
  spun(brass, pin, { to, steps: 9 })
  const rim = round(
    [x, y, z + THICK],
    r,
    [
      [1, 0, 0],
      [0, 1, 0],
    ],
    [0, 0, 1],
  )
  rubbed(bare, rim, { much: 1, seed, round: 1 })
}
