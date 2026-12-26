import type { Mesh, Point } from '../../../geometry'
import { add, tube } from '../../shapes'
import { groundAt } from './ground'

const posts: [x: number, z: number][] = [
  [12, 58],
  [27, 57],
  [41, 52],
  [54, 44],
  [65, 33],
]

/** A low fence in front of the house, half in the snow. */
export function fence([wood, snow]: [wood: Mesh, snow: Mesh]) {
  for (const [x, z] of posts) {
    const y = groundAt(x, z)
    add(
      wood,
      (m) =>
        m.lathe(
          [
            [1.5, -3],
            [1.5, 11],
          ],
          ...[x, y, z],
          6,
        ),
      { tone: 'bark3' },
    )
    snow.lathe(
      [
        [2, 10.6],
        [2.1, 11.6],
        [1.2, 13],
        [0, 13.3],
      ],
      ...([x, y, z] as Point),
      7,
    )
  }
  for (const up of [4, 8])
    add(
      wood,
      (m) => {
        const rail = posts.map(([x, z]): Point => [x, groundAt(x, z) + up, z])
        tube(m, rail, 0.8, 5)
      },
      { tone: 'bark3' },
    )
}
