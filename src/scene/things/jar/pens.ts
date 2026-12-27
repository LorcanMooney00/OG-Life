import { Mesh, place, STRIDE, type Point } from '../../geometry'
import { add, tube } from '../shapes'
import { onBody, onCap, spotOf, type Ink } from './art'
import { FLOOR, GLASS_JAR } from './glass'
import { rounded, type Outline } from './outline'

/** A pen from its foot to the end of its cap, which is up. */
const LONG = 176
const MOUTH = 114

const body: Outline = [
  [0, 0],
  [5.6, 0.2],
  [6.7, 1.6],
  [6.9, 5],
  [7, 40],
  [7.3, 80],
  [7.5, MOUTH - 1],
  [7.5, MOUTH + 1],
]
const cap: Outline = [
  [7.4, MOUTH - 0.4],
  [8.9, MOUTH],
  [9.4, MOUTH + 1.4],
  [9.3, MOUTH + 4.4],
  [8.9, MOUTH + 6],
  [8.9, MOUTH + 28],
  [8.6, MOUTH + 32],
  [8.2, LONG - 10],
  [7.6, LONG - 4],
  [6, LONG - 0.8],
  [3.4, LONG],
  [0, LONG],
]

/** Where the foot of each is, where it leans to, and which way its clip faces. */
const pens: { ink: Ink; from: Point; to: Point; clip: number }[] = [
  { ink: 'black', from: [0, FLOOR, -13], to: [-7, 193, -19], clip: 70 },
  { ink: 'green', from: [13, FLOOR, -2], to: [22, 190, -5], clip: 28 },
  { ink: 'blue', from: [-8, FLOOR, 0], to: [-23, 188, 1], clip: -34 },
  { ink: 'red', from: [2, FLOOR, 14], to: [2, 182, 19], clip: 38 },
]

/** Turned like the jar, with its print from `onto`, for which it is `long` from there on. */
function turned(
  mesh: Mesh,
  line: Outline,
  [from, long]: [number, number],
  onto: ReturnType<typeof onBody>,
) {
  const start = mesh.data.length
  mesh.lathe(rounded(line, 2), 0, 0, 0, 24)
  const { data } = mesh
  for (let i = start; i < data.length; i += STRIDE) {
    const along = Math.min(1, Math.max(0, (data[i + 1] - from) / long))
    const [u, v] = onto(along, data[i + 6])
    data[i + 6] = u
    data[i + 7] = v
  }
}

function clip(mesh: Mesh, ink: Ink, turn: number) {
  const a = (turn * Math.PI) / 180
  const line = [
    [7, LONG - 6],
    [10.4, LONG - 8],
    [11.4, LONG - 14],
    [11.3, LONG - 34],
    [10.6, LONG - 46],
  ].map(([r, y]): Point => [r * Math.sin(a), y, r * Math.cos(a)])
  const start = mesh.data.length
  tube(mesh, line, 1.7, 8)
  const [u, v] = spotOf(ink)
  for (let i = start; i < mesh.data.length; i += STRIDE) {
    mesh.data[i + 6] = u
    mesh.data[i + 7] = v
  }
}

/** Four pens that lean on the neck of the jar. */
export function penSet() {
  const mesh = new Mesh()
  for (const { ink, from, to, clip: turn } of pens) {
    const [x, y, z] = to.map((n, axis) => n - from[axis])
    const turnZ = (Math.atan2(-x, y) * 180) / Math.PI
    const turnX = (Math.asin(z / Math.hypot(x, y, z)) * 180) / Math.PI
    const one = (m: Mesh) => {
      turned(m, body, [0, MOUTH], onBody(ink))
      turned(m, cap, [MOUTH - 0.4, LONG - MOUTH], onCap(ink))
      clip(m, ink, turn)
    }
    add(mesh, one, { to: place(from, 1, 0, turnX, turnZ) })
  }
  shaded(mesh)
  return mesh
}

/** How thick a pen counts that is in the way of the light. */
const THICK = 8.5

/** They keep the light from each other, most of all where they lean together in the neck and
 * down in the jar. How much is worked out from the lines through the middle of all four. */
function shaded({ data }: Mesh) {
  for (let i = 0; i < data.length; i += STRIDE) {
    const [x, y, z, ...facing] = data.subarray(i, i + 6)
    const others = pens
      .map(({ from, to }) => {
        // The spot on that line that is just as high, which is close enough to the nearest.
        const t = Math.max(0, (y - from[1]) / (to[1] - from[1]))
        const way = [0, 1, 2].map((n) => from[n] + (to[n] - from[n]) * t)
        const [a, c] = [way[0] - x, way[2] - z]
        return { far: Math.hypot(a, c) || 1, a, c }
      })
      .sort((one, other) => one.far - other.far)
      // The first one is the pen itself.
      .slice(1)
    let open = 1
    for (const { far, a, c } of others) {
      const faces = (a * facing[0] + c * facing[2]) / far
      // Round as it is, it also darkens what only just looks past it.
      const lost = Math.max(0, (faces + 0.25) / 1.25) * Math.min(1, THICK / far)
      open *= 1 - lost
    }
    const inside = Math.min(1, Math.max(0, (GLASS_JAR.high + 14 - y) / 44))
    const deep = Math.min(1, Math.max(0, 1 - (y - FLOOR) / 60))
    data[i + 8] = open * (1 - 0.3 * inside) * (1 - 0.3 * deep * deep)
  }
}
