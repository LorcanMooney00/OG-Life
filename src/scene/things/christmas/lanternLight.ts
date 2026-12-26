import { place, type Mesh, type Point } from '../../geometry'
import { add } from '../shapes'
import { archAt, HIGH, LOW, POST, THICK } from './lanternFrame'

/** Just in front of the brass on the side of the flame. */
const INNER = POST - THICK - 0.5

/** The inner sides of the lantern, which the flame shines on. `firelit` does
 * that, and this has a finer grid for it than the brass itself. */
export function lining(mesh: Mesh) {
  const sheet = (
    m: Mesh,
    [columns, rows]: [number, number],
    at: (u: number, v: number) => Point,
    facing: Point = [0, 0, 1],
  ) => m.grid(columns, rows, (u, v) => [at(u, v), facing, 0, 0, 0.3])
  const draw = (m: Mesh) => {
    for (const way of [-1, 1])
      sheet(m, [1, 12], (u, v) => [
        way * POST + (u * 2 - 1) * THICK,
        LOW + (HIGH - LOW) * v,
        -INNER,
      ])
    sheet(m, [10, 1], (u, v) => [(u * 2 - 1) * POST, LOW + 3.6 * v, -INNER])
    sheet(m, [14, 1], (u, v) => {
      const [x, y, z] = archAt(u, -POST + 1.2)
      return [x, y - 1.5 + (HIGH - y) * v, z]
    })
  }
  for (const side of [0, 90, 180, 270])
    add(mesh, draw, { tone: 'satin1', to: place([0, 0, 0], 1, side) })
  const floor = (u: number, v: number): Point => [
    (u * 2 - 1) * INNER,
    LOW + 0.5,
    (v * 2 - 1) * INNER,
  ]
  add(mesh, (m) => sheet(m, [10, 10], floor, [0, 1, 0]), { tone: 'satin1' })
}

/** The light that gets out through the slots in its chimney. */
export function slots(mesh: Mesh) {
  for (let i = 0; i < 12; i++)
    add(
      mesh,
      (m) =>
        m.grid(1, 1, (u, v) => [
          [(u - 0.5) * 2.4, 197 + 7 * v, 13.6],
          [0, 0, 1],
          0,
          0,
          3.4 - 1.4 * v,
        ]),
      { tone: 'satin1', to: place([0, 0, 0], 1, i * 30) },
    )
}
