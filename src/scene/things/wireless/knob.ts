import type { Mesh, Point } from '../../geometry'
import { spotOf } from './art'
import { onFront } from './dial'
import { turned, type Outline } from './turned'

/** From its foot to its middle, with a groove around that. */
const body: Outline = [
  [12.4, 1, 0.4],
  [12.8, 3, 0.7],
  [12.2, 10],
  [11.4, 12.2],
  [9.8, 13],
  [8.6, 12.8],
  [8, 11.8, 0.5],
  [7.2, 12, 0.6],
  [5.6, 13.2],
  [3, 13.9],
  [0, 14.1],
]
/** The brass that it stands on. */
const ring: Outline = [
  [14, 0, 0.2],
  [14, 1, 0.5],
  [13, 1.8],
  [12, 1.8, 0.5],
]

/** One of the two knobs, and the mark on it that shows how far it is turned. */
export function knob(mesh: Mesh, brass: Mesh, at: Point, turn: number) {
  turned(mesh, body, onFront(at), { colour: 'knob' })
  turned(brass, ring, onFront(at))
  const [c, s] = [Math.cos(turn), Math.sin(turn)]
  mesh.grid(1, 1, (a, b) => {
    const [x, y] = [(a - 0.5) * 1.8, 8.8 + 2.6 * b]
    return [
      [at[0] + x * c + y * s, at[1] + y * c - x * s, at[2] + 13.4],
      [0, 0, 1],
      ...spotOf('mark'),
    ]
  })
}
