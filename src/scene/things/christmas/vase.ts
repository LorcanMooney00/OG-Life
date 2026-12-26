import { Mesh, type Point } from '../../geometry'
import { BRICK } from '../../shaders'
import type { Part } from '../shapes'
import type { Place, Room } from '../thing'
import { berried, bough } from './vase/stems'

/** How high the mouth of the vase is above the shelf. */
const MOUTH = 193

/** Sprigs of fir, each from inside the neck to its tip, and the way its flat side
 * faces. Arranged by hand: the tallest a little to the right, a long one that
 * leans out over the shelf, and short ones that hide where they all meet. */
const fir: { line: Point[]; faces: Point }[] = [
  {
    line: [
      [-9, -36, -6],
      [1, 0, -8],
      [18, 76, -16],
      [26, 128, -14],
      [44, 169, -8],
    ],
    faces: [0.2, 0, 1],
  },
  {
    line: [
      [12, -36, -3],
      [-8, 0, -5],
      [-25, 42, -10],
      [-31, 80, -6],
      [-26, 116, 0],
    ],
    faces: [-0.3, 0.1, 1],
  },
  {
    line: [
      [-13, -36, 0],
      [13, 0, 0],
      [40, 46, 2],
      [58, 72, 8],
      [75, 84, 14],
    ],
    faces: [0, 0.25, 1],
  },
  {
    line: [
      [12, -34, 4],
      [-13, 0, 6],
      [-34, 24, 14],
      [-44, 33, 20],
      [-52, 33, 24],
    ],
    faces: [0, 0.3, 1],
  },
  {
    line: [
      [-6, -34, 8],
      [7, 0, 13],
      [20, 26, 26],
      [36, 38, 34],
      [52, 40, 40],
    ],
    faces: [0.1, 0.4, 1],
  },
]

/** Bare twigs with berries, which stand higher and looser than the fir. */
const twigs: Point[][] = [
  [
    [-11, -36, -2],
    [6, 0, -2],
    [31, 58, 0],
    [44, 104, 6],
    [74, 156, 8],
  ],
  [
    [9, -36, 0],
    [-3, 0, 3],
    [-4, 58, 6],
    [6, 100, 8],
    [-2, 150, 8],
  ],
  [
    [-6, -36, 4],
    [2, 0, 9],
    [6, 34, 18],
    [16, 58, 24],
    [20, 84, 28],
  ],
]

/** A loose bunch of fir and winter berries, for the vase beside the books. */
export function vase(): Part[] {
  const mesh = new Mesh()
  fir.forEach(({ line, faces }, i) => bough(mesh, line, faces, 11 + i * 7))
  twigs.forEach((line, i) => berried(mesh, line, 3 + i * 5))
  return [{ mesh, kind: BRICK, art: 'tones' }]
}

/** Right in its mouth, on screens that are wide enough for a vase. */
export const inVase = ({ k, vase }: Room): Place[] =>
  vase ? [{ at: [vase[0], vase[1] + MOUTH * k, vase[2]] }] : []
