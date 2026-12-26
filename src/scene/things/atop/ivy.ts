import { Mesh, type Point } from '../../geometry'
import { BRICK } from '../../shaders'
import { add, type Part } from '../shapes'
import { grow, type Stem } from './grow'

/** Where the earth is in the bowl. */
const EARTH = 46

/** The stems that stand up over the bowl, those at the back first: how far each of them
 * gets, and where its end bends down to. */
const standing = [
  [-70, 84, -22, -100, 74, -12],
  [-28, 90, -18, -46, 97, -12],
  [18, 88, -22, 36, 92, -16],
  [54, 80, -18, 80, 64, -10],
  [-92, 72, 10, -120, 56, 24],
  [-52, 82, 20, -70, 70, 36],
  [-6, 86, 22, -4, 74, 44],
  [40, 80, 20, 58, 66, 36],
  [74, 60, 8, 102, 42, 18],
  [-62, 66, 50, -80, 48, 62],
  [-20, 72, 56, -28, 54, 70],
  [24, 68, 56, 36, 50, 68],
]

/** The ones that go over the crown of the bookcase and hang down, from its corner to the
 * right: how far along the first leaf is, the way they go, and how long the first and
 * the last leaf are. The one at the right creeps along behind the edge first. */
const hanging: [from: number, line: Point[], sizes: Stem['sizes']][] = [
  [
    0.14,
    [
      [-40, 52, 10],
      [-94, 64, 42],
      [-134, 42, 92],
      [-158, 19, 140],
      [-168, 5, 157],
      [-172, -36, 158],
      [-167, -74, 157],
    ],
    [30, 16],
  ],
  [
    0.2,
    [
      [-34, 52, 22],
      [-76, 62, 62],
      [-110, 38, 112],
      [-128, 19, 142],
      [-132, 6, 157],
      [-134, -18, 158],
      [-129, -38, 157],
    ],
    [30, 20],
  ],
  [
    0.3,
    [
      [-16, 52, 28],
      [-46, 62, 72],
      [-76, 38, 118],
      [-88, 19, 143],
      [-91, 6, 157],
      [-94, -40, 158],
      [-86, -74, 157],
      [-91, -94, 157],
    ],
    [30, 17],
  ],
  [
    0.3,
    [
      [0, 52, 30],
      [-14, 60, 74],
      [-32, 36, 120],
      [-42, 19, 143],
      [-45, 5, 157],
      [-47, -14, 158],
      [-43, -26, 157],
    ],
    [30, 20],
  ],
  [
    0.3,
    [
      [16, 52, 28],
      [30, 60, 72],
      [34, 36, 120],
      [30, 19, 143],
      [28, 5, 157],
      [25, -28, 158],
      [31, -60, 157],
    ],
    [30, 18],
  ],
  [
    0.26,
    [
      [30, 52, 22],
      [64, 54, 62],
      [86, 30, 104],
      [104, 20, 132],
      [128, 19, 142],
      [150, 15, 149],
      [166, 3, 157],
      [172, -14, 158],
    ],
    [28, 18],
  ],
]

/** Turned on a wheel: how far out it is, and how high. */
const bowl: [out: number, y: number][] = [
  [40, 0],
  [52, 40],
  [56, 41],
  [57, 50],
  [53, 52],
  [50, EARTH],
  [0, EARTH],
]

/** A bowl of ivy, with stems that hang over the crown of the bookcase. */
export function ivy(): Part[] {
  const mesh = new Mesh()
  add(mesh, (m) => m.lathe(bowl, 0, 0, 0, 14), { tone: 'cone1' })
  standing.forEach(([x, y, z, ...end], i) => {
    const line = [
      [x * 0.3, EARTH, z * 0.4],
      [x * 0.6, EARTH + (y - EARTH) * 0.75, z * 0.7],
      [x, y, z],
      end,
    ] as Point[]
    grow(mesh, { line, sizes: [32, 27], from: 0.4, apart: 22 }, i * 3 + 1)
  })
  hanging.forEach(([from, line, sizes], i) =>
    grow(mesh, { line, sizes, from, apart: 15, young: true }, i * 7 + 2),
  )
  return [{ mesh, kind: BRICK, art: 'tones', colour: '#dac892' }]
}
