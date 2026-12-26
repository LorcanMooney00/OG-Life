import type { Point } from '../../../geometry'
import { add } from '../../shapes'
import { chance } from '../fir'
import { GLAZED, wideAt, wobble } from './mug'
import type { Stuff } from './stuff'

const MANY = 54

/** Specks of iron in the clay, which burn through the pale glaze in the kiln. They are only
 * where one sees the mug from. */
export function specks({ tones }: Stuff) {
  for (let i = 0; i < MANY; i++) {
    // Each a good way on from the last one, so that they are spread, but not evenly.
    const turn = -0.6 + 2.6 * (((i * 0.618) % 1) - 0.5) + 0.5 * chance(i, 1)
    const high = 11 + (50 * i) / MANY + 9 * chance(i, 2)
    const size = 0.26 + 0.6 * chance(i, 3) ** 4
    const facing: Point = [Math.sin(turn), 0, Math.cos(turn)]
    const spot = (u: number, v: number): Point => {
      // A square on its tip is round enough for something so small.
      const [across, up] = [(u + v - 1) * size, (v - u) * size]
      const r = (wideAt(high + up) + GLAZED) * wobble(turn) + 0.12
      return [
        facing[0] * r + facing[2] * across,
        high + up,
        facing[2] * r - facing[0] * across,
      ]
    }
    add(tones, (m) => m.grid(1, 1, (u, v) => [spot(u, v), facing, 0, 0]), {
      tone: 'bark3',
    })
  }
}
