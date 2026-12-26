import { cross, type Mesh, type Point } from '../../geometry'

/** Half an ivy leaf, from its tip around to its stalk: how far out from the rib each
 * corner is, how far up, and how much of a vein ends there. The tip is one away from
 * the stalk. */
const outline: [x: number, y: number, vein: number][] = [
  [0, 1, 0.5],
  [0.24, 0.5, 0],
  [0.37, 0.4, 0],
  [0.64, 0.36, 0.4],
  [0.5, -0.02, 0.1],
  [0.26, -0.2, 0.3],
  [0, -0.04, 0.6],
]
/** Its veins come together this far up on the rib. */
const HEART = 0.16
/** It is folded along the rib, and its ends bend down. */
const FOLD = 0.34
const BEND = [0.36, 0.24]

/** Both halves, one after the other, and which way they face at each corner. */
const both = [-1, 1].flatMap((side) =>
  [[0, HEART, 1], ...outline].map(([x, y, vein]) => ({
    ...{ x: side * x, y, vein },
    z: FOLD * x - BEND[0] * x * x - BEND[1] * y * Math.abs(y),
    lean: side * (2 * BEND[0] * x - FOLD),
    rise: 2 * BEND[1] * Math.abs(y),
  })),
)

export type Leaf = {
  /** Where its stalk ends. */
  at: Point
  /** Where its tip points, and the way it faces. Both are one long. */
  up: Point
  faces: Point
  size: number
  /** Its colour, as a place in the palette, and how far it is from there to that of
   * its veins. */
  tone: number
  paler: number
  /** How much light gets to it. */
  open: number
}

/** Adds an ivy leaf. All of it is written out, as there are more than a hundred. */
export function leaf(
  mesh: Mesh,
  { at, up, faces, size, tone, paler, open }: Leaf,
) {
  const over = cross(up, faces)
  const first = mesh.size
  for (let i = 0; i < both.length; i++) {
    const { x, y, z, vein, lean, rise } = both[i]
    mesh.put(
      at[0] + size * (over[0] * x + up[0] * y + faces[0] * z),
      at[1] + size * (over[1] * x + up[1] * y + faces[1] * z),
      at[2] + size * (over[2] * x + up[2] * y + faces[2] * z),
      over[0] * lean + up[0] * rise + faces[0],
      over[1] * lean + up[1] * rise + faces[1],
      over[2] * lean + up[2] * rise + faces[2],
      tone + paler * vein,
      0.5,
      open,
    )
  }
  // Each half is a fan around the spot where the veins come together.
  for (const heart of [first, first + both.length / 2])
    for (let n = heart + 1; n < heart + outline.length; n++)
      mesh.triangle(heart, n, n + 1)
}
