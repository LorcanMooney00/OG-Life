import type { Mesh, Point } from '../../geometry'
import { DEEP, HIGH } from './case'

/** Half as wide as a strap is, and how thick. */
const HALF = 9
const THICK = 2.4
/** How high the middle of a buckle is. */
const BUCKLE = 57

/** From the back over the lid and down the front, as height and depth, and the way it
 * faces there. */
const path: [y: number, z: number, up: number, out: number][] = [
  [HIGH, -DEEP, 1, 0],
  [HIGH, DEEP - 10, 1, 0],
  [HIGH - 1.4, DEEP - 3.6, 0.7, 0.7],
  [HIGH - 9, DEEP, 0, 1],
  [0, DEEP, 0, 1],
]
/** Across it, from its left edge to the right, and how far it leans there. */
const across: [x: number, out: number, lean: number, open: number][] = [
  [-HALF, 0, -1, 0.5],
  [1 - HALF, THICK, 0, 1],
  [HALF - 1, THICK, 0, 1],
  [HALF, 0, 1, 0.5],
]

/** A leather strap around the case, `x` from its middle. */
export function strap(mesh: Mesh, x: number) {
  mesh.grid(across.length - 1, path.length - 1, (u, v) => {
    const [dx, out, lean, open] = across[Math.round(u * (across.length - 1))]
    const [y, z, up, way] = path[Math.round(v * (path.length - 1))]
    const flat = 1 - Math.abs(lean)
    const at: Point = [x + dx, y + up * out, z + way * out]
    return [at, [lean, up * flat, way * flat], 0, 0, open]
  })
}

/** Across the frame of a buckle, from its outer edge to the inner one. */
const frame: [inwards: number, out: number, lean: number][] = [
  [0, 0, 1],
  [1.2, 2, 0.5],
  [3, 2, -0.5],
  [4, 0, -1],
]

/** The brass frame that a strap goes through, and its pin. */
export function buckle(mesh: Mesh, x: number) {
  const z = DEEP + THICK
  const [wide, high] = [HALF + 3.4, 8]
  mesh.grid(4, frame.length - 1, (u, v) => {
    const turn = Math.round(u * 4) % 4
    const [cx, cy] = [turn === 1 || turn === 2 ? 1 : -1, turn > 1 ? 1 : -1]
    const [inwards, out, lean] = frame[Math.round(v * (frame.length - 1))]
    const at: Point = [
      x + cx * (wide - inwards),
      BUCKLE + cy * (high - inwards),
      z + out,
    ]
    return [at, [cx * lean, cy * lean, 1], at[0] / 90, at[1] / 90]
  })
  mesh.grid(1, 2, (u, v) => {
    const way = 2 * v - 1
    const at: Point = [x + (2 * u - 1) * HALF, BUCKLE + 1.3 * way, z + 1]
    if (!way) at[2] += 1.4
    return [at, [0, way, 1], at[0] / 90, at[1] / 90]
  })
}
