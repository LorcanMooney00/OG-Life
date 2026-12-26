import { STRIDE, type Mesh, type Point } from '../../geometry'
import type { Outline } from '../outline'
import { curve } from '../shapes'
import { spout } from '../spout'
import { down } from './bands'
import { fromAbove } from './thrown'

/** Where on the shoulder the loops are, that hold the handle. */
const LOOP = [33.5, 66]
/** From inside the belly out to its tip. */
const BEND = curve(
  [
    [-29, 28, 0],
    [-46, 31, 0],
    [-58, 42, 0],
    [-65, 56, 0],
    [-75, 69, 0],
  ],
  6,
)
/** Its lip, and back down inside. */
const LIP: Outline = [
  [5.5, 0.985],
  [5.3, 1],
  [4.2, 1],
  [3.8, 0.96],
  [0, 0.9],
]

/** The spout of the pot, drawn out of the belly and cut level. */
export function neck(mesh: Mesh) {
  const start = mesh.data.length
  const side = Array.from({ length: 20 }, (_, i): [number, number] => {
    const far = i / 19
    // Wider where it comes out of the belly, as a finger has smoothed it on there.
    const joint = 3.2 * Math.exp(-Math.max(0, far - 0.2) * 14)
    return [4.8 + 5.8 * (1 - far) ** 1.2 + joint, far * 0.97]
  })
  spout(mesh, BEND, [...side, ...LIP], { level: 0.6, steps: 18 })
  // The glaze breaks at its tip, and has streaks as wide as those of the belly.
  glazed(mesh, start, (far) => 0.5 - 0.5 * far ** 3, 0.3)
  shaded(mesh, [-43, 31, 0], 15)
}

/** A loop of clay for one end of the handle. It stands square on the shoulder. */
export function loop(mesh: Mesh, way: number) {
  const start = mesh.data.length
  const [x, y] = LOOP
  /** So far down the shoulder and so far off it. */
  const at = (down: number, off: number): Point => [
    way * (x + 0.83 * down + 0.555 * off),
    y - 0.555 * down + 0.83 * off,
    0,
  ]
  const ring = Array.from({ length: 15 }, (_, i) => {
    const a = (i / 14 - 0.5) * Math.PI * 1.36
    return at(6.4 * Math.sin(a), 6.6 * Math.cos(a) + 2)
  })
  // Pressed on with a thumb, which spreads both of its ends.
  const side = Array.from({ length: 15 }, (_, i): [number, number] => {
    const far = i / 14
    return [2.3 + 1.9 * Math.abs(far * 2 - 1) ** 5, far]
  })
  spout(mesh, ring, side, { steps: 9 })
  glazed(mesh, start, (far) => 0.09 + 0.3 * Math.abs(far * 2 - 1), 0.2)
  for (const end of [-6, 6]) shaded(mesh, at(end, 0), 5)
}

/** Less light gets into the corner where something was joined on. */
function shaded({ data }: Mesh, [x, y, z]: Point, near: number) {
  // No lists in here, as it goes through all of the pot each time.
  for (let i = 0; i < data.length; i += STRIDE) {
    const a = data[i] - x
    const b = data[i + 1] - y
    const c = data[i + 2] - z
    const far = (a * a + b * b + c * c) / (near * near)
    if (far < 6) data[i + 8] *= 1 - 0.55 * Math.exp(-far)
  }
}

/** Gives everything from `start` on the glaze of the cups. `at` is where in it a spot is,
 * by how far along that is, and `round` how much of its width goes around it once. */
function glazed(
  { data }: Mesh,
  start: number,
  at: (far: number) => number,
  round: number,
) {
  for (let i = start; i < data.length; i += STRIDE) {
    data[i + 6] *= round
    data[i + 7] = down('cup', at(data[i + 7]))
    data[i + 8] = fromAbove(data[i + 4])
  }
}
