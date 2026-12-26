import { STRIDE, type Mesh, type Point } from '../../geometry'
import { curve } from '../shapes'
import { spout } from '../spout'
import { down } from './bands'

/** Its right half, from where it is hooked through a loop of the pot to its top. */
const HALF: Point[] = [
  [34.6, 67, -3],
  [37.6, 73, 3.6],
  [41, 82, 1],
  [43.6, 96, 0],
  [41.4, 112, 0],
  [30, 130.5, 0],
]
const ARCH = curve(
  [
    ...HALF.map(([x, y, z]): Point => [-x, y, z]),
    [0, 141, 0],
    ...[...HALF].reverse(),
  ],
  6,
)
/** From one turn of the cane down to the next, and up again. */
const STEPS = 110

/** The handle over the pot, wound with cane. */
export function handle(mesh: Mesh) {
  const start = mesh.data.length
  spout(
    mesh,
    ARCH,
    Array.from({ length: STEPS + 1 }, (_, i): [number, number] => {
      const far = i / STEPS
      const thick = 2.6 + 2 * Math.sin(Math.PI * far) ** 0.6
      return [thick * (i % 2 ? 1 : 0.92), far]
    }),
    { steps: 8 },
  )
  const { data } = mesh
  for (let i = start; i < data.length; i += STRIDE) {
    const step = Math.round(data[i + 7] * STEPS)
    data[i + 7] = down('cane', ((step >> 1) * 0.37) % 1)
    data[i + 8] = step % 2 ? 1 : 0.42
  }
}
