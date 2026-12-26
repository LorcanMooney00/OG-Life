import type { Mesh } from '../../geometry'
import { smooth } from '../outline'
import { thrown } from './thrown'

/** How wide its foot is. */
export const FOOT = 11.6

/** A cup without a handle. No two are quite alike, which is what `seed` is for. */
export function cup(mesh: Mesh, seed: number) {
  thrown(
    mesh,
    [
      [10.4, 0],
      [FOOT - 0.4, 0.3],
      [FOOT, 1.8],
      ...smooth(
        [
          [FOOT - 0.2, 3.2],
          [15.4, 6.4],
          [18.2, 13],
          [18.8, 22],
          [19.4, 31],
          [19.8, 35],
        ],
        3,
      ),
      [19.4, 36.2],
      [18.5, 36.5],
    ],
    'cup',
    { steps: 28, seed },
  )
  thrown(
    mesh,
    [
      [18.5, 36.5],
      [17.8, 35.6],
      [17.5, 31],
      [16.6, 15],
      [11, 7],
      [0, 6],
    ],
    'cup',
    { steps: 28, seed, part: [0, 0.6] },
  )
}
