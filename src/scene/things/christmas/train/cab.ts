import type { Point } from '../../../geometry'
import { roof } from './roof'
import type { Stuff } from './stuff'
import { frame, wall } from './window'
import { planed, sawn } from './wood'
import { rubbed, straight } from './worn'

const [BACK, FRONT] = [2, 38]
const [LOW, HIGH] = [19, 72]
const HALF = 19
/** How thick its walls are, and how round their edges. */
const THICK = 4.5
const ROUND = 1.3

/** The roof keeps the light off its top. */
const shaded = ([, y]: Point) => 0.35 + 0.65 * Math.min(1, (HIGH - y) / 9)

/** Where the driver would be. */
export function cab({ red, bare, brass }: Stuff) {
  const front: [Point, Point] = [
    [FRONT - THICK, LOW, -HALF],
    [FRONT, HIGH, HALF - ROUND],
  ]
  sawn(red, ...front, {
    ...{ grain: 1, from: 0.4, round: 0.8, cells: [1, 5, 2], open: shaded },
  })
  // What one sees of the other walls through the window.
  const others: [Point, Point][] = [
    [
      [BACK, LOW, -HALF],
      [BACK + THICK, HIGH, HALF - ROUND],
    ],
    [
      [BACK, LOW, -HALF],
      [FRONT, HIGH, THICK - HALF],
    ],
  ]
  for (const [low, high] of others)
    sawn(red, low, high, { grain: 1, round: 0.8, open: () => 0.1 })
  const side: Parameters<typeof wall>[1] = {
    ...{ low: [BACK, LOW], high: [FRONT, HIGH], z: HALF, round: ROUND },
  }
  planed(red, (m) => wall(m, side), { grain: 1, from: 0.83, open: shaded })
  frame(brass, HALF)
  roof(bare, {
    ...{ from: BACK - 4, to: FRONT + 5, half: HALF + 5 },
    ...{ eave: HIGH - 1, ridge: HIGH + 11 },
  })
  for (const [x, way] of [
    [BACK, -1],
    [FRONT, 1],
  ])
    rubbed(
      bare,
      straight([x, HIGH - 4, HALF], [x, LOW, HALF], [way, 0, 0], [0, 0, 1]),
      { much: 1.3, seed: 9 + way, round: ROUND },
    )
}
