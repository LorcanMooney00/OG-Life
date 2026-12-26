import { place, type Mesh, type Point } from '../../geometry'
import { add, tube } from '../shapes'
import { turned, type Outline } from './turned'

/** Which way each leg goes, how far out it stands, and from where on the head it does. */
const ways = [24, 144, 264]
const OUT = 72
const HEAD = { out: 10, y: 141 }
/** How large the ball is that it stands on. */
const BALL = 3.6
/** How far up each leg a thin rod holds it. */
const ROD = 58

const rad = Math.PI / 180
const [across, up] = [OUT - HEAD.out, HEAD.y - BALL]
const LONG = Math.hypot(across, up)
const LEAN = Math.atan2(across, up) / rad

/** Draws something for each leg, up along y from its foot. */
function each(mesh: Mesh, draw: (mesh: Mesh, i: number) => void) {
  const leaning = place([OUT, BALL, 0], 1, 0, 0, LEAN)
  ways.forEach((way, i) => {
    const one = (m: Mesh) => add(m, (leg) => draw(leg, i), { to: leaning })
    add(mesh, one, { to: place([0, 0, 0], 1, -way) })
  })
}

/** From the foot up: a long taper, a ring, a part as full as a vase, and one more ring. */
const wood: Outline = [
  [3, 9],
  [3.4, 11, 0.6],
  [4.6, 12.4],
  [4.8, 14],
  [4.4, 15.6],
  [3.4, 17, 0.6],
  [3.5, 20],
  [4.2, 40],
  [5, 58],
  [5.3, 66],
  [4.6, 69, 0.7],
  [4.4, 70.4, 0.5],
  [6.2, 71.6],
  [7, 73.4],
  [7, 75],
  [6.2, 76.8],
  [4.4, 78, 0.5],
  [4.6, 79.6, 0.7],
  [5.6, 86],
  [6.9, 94],
  [7.4, 101],
  [7, 109],
  [5.8, 118],
  [4.7, 126],
  [4.4, 129, 0.6],
  [6, 130.4],
  [6.4, 132],
  [5.8, 133.8],
  [4.6, 135, 0.6],
  [4.8, LONG],
]
export const legs = (mesh: Mesh) =>
  each(mesh, (m, i) => turned(m, wood, { steps: 14, from: 0.42 + i * 0.13 }))

const foot: Outline = [
  [0, -BALL],
  [2.6, -3],
  [4.2, -1.2],
  [4.5, 0.6],
  [3.8, 2.8],
  [3, 4, 0.5],
  [4, 5],
  [4.3, 6],
  [4.3, 9.4],
  [3.6, 10.4, 0.6],
]
const collar = (at: number, out: number, high: number): Outline => [
  [out - 1, at - high, 0.5],
  [out, at - high + 0.6],
  [out + 0.4, at],
  [out, at + high - 0.6],
  [out - 1, at + high, 0.5],
]
/** Where the rods meet, from there down. */
const middle: Outline = [
  [0, -8.6],
  [2, -8],
  [2.8, -6.2],
  [2.2, -4.2],
  [3.2, -3],
  [5.6, -1.6],
  [6, 0.4],
  [5.4, 2.4],
  [2.6, 3.8],
  [0, 4.2],
]

/** Their brass: feet, collars, and the rods that keep them from sliding apart. */
export function fittings(mesh: Mesh) {
  each(mesh, (m) => {
    for (const part of [
      foot,
      collar(ROD, 5.2, 2.6),
      collar(LONG - 9, 5.8, 3.4),
    ])
      turned(m, part, { steps: 14 })
  })
  const y = BALL + ROD * Math.cos(LEAN * rad)
  const far = OUT - ROD * Math.sin(LEAN * rad)
  turned(mesh, middle, { steps: 14, to: place([0, y, 0]) })
  for (const way of ways) {
    const [c, s] = [Math.cos(way * rad), Math.sin(way * rad)]
    const line = [4, far - 3].map((out): Point => [out * c, y, out * s])
    tube(mesh, line, 1.2, 6)
  }
}
