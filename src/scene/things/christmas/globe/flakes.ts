import { Mesh, STRIDE, type Point } from '../../../geometry'
import { chance } from '../fir'

/** How far from the middle a flake may be: outside the cabin and within the
 * glass, however it whirls. */
const [NEAR, FAR] = [60, 91]

/** Fine snow in the air, around the middle of the glass. */
export function flakes(count: number, middle: Point) {
  const mesh = new Mesh()
  for (let i = 0; i < count; i++) {
    const far = Math.cbrt(NEAR ** 3 + (FAR ** 3 - NEAR ** 3) * chance(i, 1))
    const up = chance(i, 2) * 2 - 1
    const turn = chance(i, 3) * Math.PI * 2
    const flat = Math.sqrt(1 - up * up) * far
    const at: Point = [Math.sin(turn) * flat, up * far, Math.cos(turn) * flat]
    const size = 0.42 + 0.75 * chance(i, 4) ** 4
    // One corner more than it takes would only cost time: a dot fits in three.
    for (let j = 0; j < 3; j++) {
      const a = (j / 3) * Math.PI * 2
      const [x, y] = [2 * Math.sin(a), 2 * Math.cos(a)]
      mesh.corners.push(mesh.data.length / STRIDE)
      mesh.data.push(
        ...[
          middle[0] + at[0] + x * size,
          middle[1] + at[1] + y * size,
          middle[2] + at[2],
        ],
        ...[0, 0, 1, x, y, 1],
      )
    }
  }
  return mesh
}
