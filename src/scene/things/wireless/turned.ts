import { STRIDE, type Matrix, type Mesh } from '../../geometry'
import { add } from '../shapes'
import { spotOf, type Plain } from './art'

/** Up along what is turned: how far out it is there, how high, and how much light gets
 * there, or all of it. */
export type Outline = [out: number, high: number, open?: number][]

/** Something turned on a lathe, in a plain colour if that is given. */
export function turned(
  mesh: Mesh,
  outline: Outline,
  to: Matrix,
  { colour, steps = 32 }: { colour?: Plain; steps?: number } = {},
) {
  const { size } = mesh
  const line = outline.map(([out, high]): [number, number] => [out, high])
  add(mesh, (m) => m.lathe(line, 0, 0, 0, steps), { to })
  const spot = colour && spotOf(colour)
  for (let i = size; i < mesh.size; i++) {
    const at = i * STRIDE
    const row = Math.floor((i - size) / (steps + 1))
    if (spot) mesh.data.set(spot, at + 6)
    mesh.data[at + 8] = outline[row][2] ?? 1
  }
}
