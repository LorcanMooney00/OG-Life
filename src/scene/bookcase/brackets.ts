import { place, type Mesh, type Point } from '../geometry'
import { QUARTER, type Pair, type Spot } from '../room/outline'
import { mould } from '../room/profile'
import { curve, move } from '../things/shapes'
import { GRAIN, type Case } from './joinery'

/** Half as wide as it is, and how far down it goes. */
const HALF = 27
export const DOWN = 118
/** Along its front from the lower board to the wall, as [forward, up]: a scroll, and a
 * long wave back. */
const scroll: Pair[] = [
  [4, -10],
  [17, -17],
  [24, -31],
  [21, -47],
  [9, -58],
  [-8, -61],
  [-24, -55],
  [-40, -46],
  [-60, -42],
  [-86, -46],
  [-116, -60],
  [-150, -80],
  [-190, -98],
  [-232, -110],
  [-300, -118],
]
/** The plate it carries the case with. */
const plate: Spot[] = [
  [-6, 0],
  [6, 0],
  [6, -4],
  [4, -4, -QUARTER],
  [0, -10],
  [-6, -10],
]

/** Where they are: under the uprights, or a little way in from the ends. */
export const bracketsOf = ({ end, posts }: Case) =>
  posts.length ? [-end + 70, ...posts, end - 70] : [-end * 0.62, end * 0.62]

/** One of them, with three reeds along its front. */
function bracket(mesh: Mesh, x: number, top: number, rear: number) {
  const line = curve(
    scroll.map(([z, y]): Point => [0, y, z]),
    3,
  )
  const last = line.length - 1
  const lengths = line.map(() => 0)
  for (let i = 1; i <= last; i++)
    lengths[i] =
      lengths[i - 1] +
      Math.hypot(line[i][1] - line[i - 1][1], line[i][2] - line[i - 1][2])
  /** Which way the front faces there. */
  const facing = (i: number): Pair => {
    const [a, b] = [line[Math.max(0, i - 1)], line[Math.min(last, i + 1)]]
    const [dy, dz] = [b[1] - a[1], b[2] - a[2]]
    const long = Math.hypot(dy, dz) || 1
    return [dz / long, -dy / long]
  }
  // Across: a flat edge, then three reeds.
  const across: [x: number, deep: number, lean: number, open: number][] = [
    [-HALF, 0, 0, 1],
    [-HALF + 4, 0, 0, 1],
  ]
  const wide = (2 * HALF - 8) / 3
  for (let reed = 0; reed < 3; reed++)
    for (let n = 0; n <= 6; n++) {
      const a = Math.PI * (n / 6 - 0.5) * 0.86
      across.push([
        -HALF +
          4 +
          wide * (reed + 0.5 + Math.sin(a) / Math.sin(Math.PI * 0.43) / 2),
        3.4 - 5.2 * (Math.cos(a) - Math.cos(Math.PI * 0.43)),
        Math.sin(a),
        0.5 + 0.5 * Math.cos(a),
      ])
    }
  across.push([HALF - 4, 0, 0, 1], [HALF, 0, 0, 1])
  /** What is under the case and far back has little light. */
  const lit = (y: number, z: number) =>
    Math.min(1, 0.5 - y / 60) * (0.45 + 0.55 * Math.min(1, (z - rear) / 200))
  mesh.grid(across.length - 1, last, (u, v) => {
    const [dx, deep, lean, open] = across[Math.round(u * (across.length - 1))]
    const i = Math.round(v * last)
    const [ny, nz] = facing(i)
    const [, y, z] = line[i]
    const flat = Math.sqrt(1 - lean * lean)
    return [
      [x + dx, top + y - ny * deep, z - nz * deep],
      [lean, ny * flat, nz * flat],
      lengths[i] / GRAIN[0] + 0.1,
      dx / GRAIN[1] + 0.4,
      open * lit(y, z),
    ]
  })
  // Its flat sides, with a rim along the edge that stands out a little.
  for (const side of [-1, 1])
    mesh.grid(last, 4, (u, v) => {
      const i = Math.round(u * last)
      const [, y, z] = line[i]
      const [ny, nz] = facing(i)
      const part = Math.round(v * 4)
      const [inward, out, tilt] = [
        [0, 0, 0],
        [5, 0, 0],
        [5, 0, 0.8],
        [7, -2.5, 0.5],
        [0, -2.5, 0],
      ][part]
      const py = part === 4 ? -8 : Math.min(-8, y - ny * inward)
      const pz = z - nz * inward * Number(part < 4)
      return [
        [x + side * (HALF + out), top + py, pz],
        [side, -ny * tilt, -nz * tilt],
        pz / GRAIN[0] + 0.3,
        py / GRAIN[1] + 0.7,
        (part === 2 || part === 3 ? 0.6 : 1) * lit(Math.min(py, -14), pz),
      ]
    })
  const start = mesh.data.length
  mould(
    mesh,
    plate,
    [
      [x + HALF, -rear],
      [x + HALF, -26],
      [x - HALF, -26],
      [x - HALF, -rear],
    ],
    { grain: GRAIN, shift: [0.4, 0.9], soft: 0.8 },
  )
  move(mesh.data, start, place([0, top, 0], 1, 0, -90))
}

export function brackets(mesh: Mesh, room: Case) {
  for (const x of bracketsOf(room)) bracket(mesh, x, room.foot, room.rear)
}
