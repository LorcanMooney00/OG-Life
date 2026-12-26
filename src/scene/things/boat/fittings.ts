import { place, type Mesh, type Point } from '../../geometry'
import { add, tube } from '../shapes'
import { shrouds } from './rigging'
import { boom, bowsprit, mast, on } from './spars'

const ball: [number, number][] = [
  [1.9, -1.6],
  [2, 0],
  [1.1, 0.7],
  [1.9, 1.3],
  [2.6, 2.4],
  [2.8, 3.4],
  [2.5, 4.6],
  [1.6, 5.6],
  [0, 6],
]
const band = (r: number): [number, number][] => [
  [r, -1.6],
  [r + 0.7, -1.2],
  [r + 0.7, 1.2],
  [r, 1.6],
]

/** What there is of brass on the spars. */
export function fittings(mesh: Mesh) {
  const at = (
    outline: [number, number][],
    spot: Point,
    lean: number,
    deep = 0,
  ) =>
    add(mesh, (m) => m.lathe(outline, 0, 0, 0, 16), {
      to: place(spot, 1, 0, deep, lean),
    })
  at(ball, on(mast, 1), 2)
  at(band(2.9), on(mast, 0.118), 2)
  at(band(2.3), on(mast, 0.74), 2)
  at(band(1.6), on(bowsprit, 0.96), -74)
  at(band(1.5), on(boom, 0.975), 88, 8)
  // What holds the shrouds to the hull.
  for (const [x, y, z] of shrouds) {
    const line = [0.4, -3, -7].map((down): Point => [x, y + down, z + 0.9])
    tube(mesh, line, 0.6, 4)
  }
}
