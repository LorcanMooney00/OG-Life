import type { Mesh, Point } from '../../../geometry'
import { curve } from '../../shapes'
import { cord } from '../cord'
import { sprig } from '../sprig'

/** How far one turn of the twine is from the other. */
const APART = 1.4

/** Twine round a parcel of this size and its bow, with fir and berries under it. */
export function tied(mesh: Mesh, [w, h, d]: Point) {
  const [x, y, z] = [-2, h * 0.56, d / 2]
  const lay = (line: Point[]) => cord(mesh, line, 1.1, 'twine')
  for (const n of [-APART, APART]) {
    lay([
      [x + n, 0, z],
      [x + n, h - 1, z + 1],
      [x + n, h + 1, z - 1],
    ])
    lay([
      [-w / 2 - 1, y + n, z - 1],
      [-w / 2 + 1, y + n, z + 1],
      [w / 2 - 1, y + n, z + 1],
      [w / 2 + 0.6, y + n, z - 1],
      [w / 2 + 0.6, y + n, 2 - z],
    ])
  }
  sprig(mesh, {
    from: [x + 14, y - 20, z + 4],
    to: [x - 18, y + 30, z + 5],
    berries: [
      [x - 9, y - 1, z + 8],
      [x - 1, y + 9, z + 9],
      [x + 3, y - 8, z + 8],
    ],
  })
  for (const way of [-1, 1]) {
    const loop: Point[] = [
      [0, 0, 6],
      [9, 7, 9],
      [19, 6, 8],
      [19, -3, 5],
      [9, -3, 5],
      [0, 0, 6],
    ]
    const end: Point[] = [
      [0, 0, 6],
      [5, -9, 7],
      [12, -18, 4],
      [11, way > 0 ? -28 : -31, 2],
    ]
    for (const line of [loop, end])
      lay(curve(line.map(([a, b, c]) => [x + way * a, y + b, z + c])))
  }
}
