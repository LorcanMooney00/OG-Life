import { place, type Mesh, type Point } from '../geometry'
import { one, type Pair, type Spot } from '../room/outline'
import { mould } from '../room/profile'
import { curve, move } from '../things/shapes'
import { again, GRAIN, mark, type Case } from './joinery'
import { middleOf } from './sides'

/** Half as wide as it is, and how far down it goes. */
const HALF = 23
export const DOWN = 118
/** So far in from the middle of the last uprights, for the plate to end with the case. */
const IN = 3
/** Along its front from the lower board on, as [forward, up]: a scroll. */
const scroll: Pair[] = [
  [-4, -5],
  [8, -11],
  [19, -19],
  [24, -32],
  [20, -48],
  [8, -58],
  [-9, -61],
  [-25, -55],
  [-41, -46],
]
/** And from there a long wave back to the wall. */
const wave: Pair[] = [
  [-62, -42],
  [-88, -47],
  [-120, -62],
  [-160, -85],
  [-205, -104],
  [-250, -114],
  [-300, -DOWN],
]
/** The plate it carries the case with. */
const plate: Spot[] = [
  [-6, 0],
  [4, 0],
  [4, -4],
  [-1, -10],
  [-6, -10],
]
/** Over its front from one side to the other: a flat edge, three reeds, and another. */
const EDGE = 4
const ACROSS = reeds()

type Place = { x: number; deep: number; lean: number; open: number }
function reeds(): Place[] {
  const flat = (x: number): Place => ({ x, deep: 0, lean: 0, open: 1 })
  const wide = (2 * (HALF - EDGE)) / 3
  const widest = 0.43 * Math.PI
  const round = [0, 1, 2].flatMap((reed) =>
    [-1, -0.55, 0, 0.55, 1].map((t): Place => {
      const a = t * widest
      const x = reed - 1 + Math.sin(a) / Math.sin(widest) / 2
      return {
        ...{ x: x * wide, deep: 3.4 - 5.2 * (Math.cos(a) - Math.cos(widest)) },
        ...{ lean: Math.sin(a), open: 0.4 + 0.6 * Math.cos(a) },
      }
    }),
  )
  return [
    ...[flat(-HALF), flat(EDGE - HALF)],
    ...round,
    ...[flat(HALF - EDGE), flat(HALF)],
  ]
}

/** Where they are: right under all that stands on the lowest board. */
export const bracketsOf = (room: Case) => {
  const last = middleOf(room) - IN
  return [-last, ...room.posts, last]
}

/** One of them, right under the middle of the case. */
function bracket(mesh: Mesh, rear: number) {
  const front = curve(
    scroll.map(([z, y]): Point => [0, y, z]),
    2,
  )
  const line: Pair[] = [
    ...front.map(([, y, z]): Pair => [y, z]),
    ...wave.map(([z, y]): Pair => [y, z]),
  ]
  const last = line.length - 1
  const lengths = [0]
  for (let i = 1; i <= last; i++)
    lengths.push(
      lengths[i - 1] +
        Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]),
    )
  /** Which way the front faces, for each spot of the line. */
  const facing = line.map((_, i) => {
    const [a, b] = [line[Math.max(0, i - 1)], line[Math.min(last, i + 1)]]
    return one([b[1] - a[1], a[0] - b[0]])
  })
  /** What is right under the case and far back has little light. */
  const lit = (y: number, z: number) =>
    Math.min(1, 0.45 - y / 70) * (0.4 + 0.6 * Math.min(1, (z - rear) / 220))
  mesh.grid(ACROSS.length - 1, last, (u, v) => {
    const { x, deep, lean, open } = ACROSS[Math.round(u * (ACROSS.length - 1))]
    const i = Math.round(v * last)
    const [[y, z], [ny, nz]] = [line[i], facing[i]]
    const flat = Math.sqrt(1 - lean * lean)
    return [
      [x, y - ny * deep, z - nz * deep],
      [lean, ny * flat, nz * flat],
      lengths[i] / GRAIN[0] + 0.1,
      x / GRAIN[1] + 0.4,
      open * lit(y, z),
    ]
  })
  // Its flat sides, with a rim along the edge that stands out a little.
  const sides = [
    { inward: 0, out: 0, tilt: 0, open: 1 },
    { inward: 5, out: 0, tilt: 0.3, open: 0.9 },
    { inward: 7, out: -2.5, tilt: 0.5, open: 0.6 },
  ]
  for (const side of [-1, 1])
    mesh.grid(last, sides.length, (u, v) => {
      const i = Math.round(u * last)
      const [[y, z], [ny, nz]] = [line[i], facing[i]]
      const part = sides[Math.round(v * sides.length)]
      // The last row is under the plate.
      const { inward, out, tilt, open } = part ?? { ...sides[2], tilt: 0 }
      const down = part ? Math.min(-6, y - ny * inward) : -6
      const at = part ? z - nz * inward : z
      return [
        [side * (HALF + out), down, at],
        [side, -ny * tilt, -nz * tilt],
        at / GRAIN[0] + 0.3,
        down / GRAIN[1] + 0.7,
        open * lit(Math.min(down, -12), at),
      ]
    })
  const start = mesh.data.length
  mould(
    mesh,
    plate,
    [
      [HALF, -rear],
      [HALF, -26],
      [-HALF, -26],
      [-HALF, -rear],
    ],
    { grain: GRAIN, shift: [0.4, 0.9], soft: 0.5 },
  )
  move(mesh.data, start, place([0, 0, 0], 1, 0, -90))
}

export function brackets(mesh: Mesh, room: Case) {
  const [first, ...others] = bracketsOf(room)
  const from = mark(mesh)
  bracket(mesh, room.rear)
  move(mesh.data, from[0], place([first, room.foot, 0]))
  const to = mark(mesh)
  for (const x of others) again(mesh, from, to, x - first)
}
