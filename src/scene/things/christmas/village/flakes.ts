import { Mesh, type Point } from '../../../geometry'
import { chance } from '../fir'

/** How far from the middle a flake may be, to stay within the glass however it
 * whirls. */
const REACH = 88
const small: [number, number][] = [
  [0, -1],
  [1, 0],
  [0, 1],
]
const large: [number, number][] = [
  [0, -1],
  [0.8, -0.6],
  [0.8, 0.6],
  [0, 1],
]

/** Snow in the air, around the middle of the glass. */
export function flakes(count: number, few: number) {
  const mesh = new Mesh()
  for (let i = 0; i < count; i++) {
    const close = i < few
    // As many in every part of the ball, but the large ones only further out.
    const far = close ? 0.62 + 0.36 * chance(i, 1) : Math.cbrt(chance(i, 1))
    const up = chance(i, 2) * 2 - 1
    const turn = chance(i, 3) * Math.PI * 2
    const flat = Math.sqrt(1 - up * up) * far * REACH
    const at: Point = [
      Math.sin(turn) * flat,
      up * far * REACH,
      Math.cos(turn) * flat,
    ]
    const size = close ? 1.7 + 0.8 * chance(i, 4) : 0.8 + 0.5 * chance(i, 4)
    const outline = (close ? large : small).map(
      ([r, h]) => [r * size, h * size] as [number, number],
    )
    mesh.lathe(outline, ...at, close ? 7 : 4)
  }
  return mesh
}
