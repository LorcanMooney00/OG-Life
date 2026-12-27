import { unit, type Mesh, type Point } from '../../geometry'
import { onLabel, spotOf } from './art'

/** Half as wide and as high as it is, and how thick. */
const HALF: [wide: number, high: number] = [34.8, 15.4]
const [WIDE, HIGH] = HALF
const THICK = 1.7
const ROUND = 2.6
/** How much of its edge is softened, for the light to catch. */
const SOFT = 0.5
/** The holes are drawn on it, for a card of 66.8 by 29.6: 17 to either side of the middle,
 * and 3.6 below the upper edge. */
export const HOLE: [across: number, high: number] = [
  (17 / 33.4) * WIDE,
  (1 - 3.6 / 14.8) * HIGH,
]

/** How far to the front it is there: bent round the jar, and its lower corners curl up. */
export function bend(x: number, y: number) {
  const [a, b] = [x / WIDE, y / HIGH]
  const curl = (n: number) => Math.max(0, n - 0.55) ** 2
  return (
    1.7 * (1 - a * a) +
    12 * curl(0.62 * a - 0.42 * b) +
    5 * curl(-0.6 * a - 0.4 * b)
  )
}

/** Which way it faces there. */
function facing(x: number, y: number): Point {
  const near = 0.05
  const p = (bend(x - near, y) - bend(x + near, y)) / (2 * near)
  const q = (bend(x, y - near) - bend(x, y + near)) / (2 * near)
  return unit([p, q, 1])
}

/** Once round it, anticlockwise, with rounded corners. */
function outline(inset: number) {
  const r = ROUND - inset
  return [
    [1, -1],
    [1, 1],
    [-1, 1],
    [-1, -1],
  ].flatMap(([x, y], corner) => {
    const arc = Array.from({ length: 4 }, (_, i) => {
      const a = (corner - 1 + i / 3) * (Math.PI / 2)
      const way: [number, number] = [Math.cos(a), Math.sin(a)]
      return {
        at: [
          x * (WIDE - ROUND) + r * way[0],
          y * (HIGH - ROUND) + r * way[1],
        ] as [number, number],
        way,
      }
    })
    // More of them along its long sides, which are bent.
    const [from, step] = [x * (WIDE - ROUND), (-2 * x * (WIDE - ROUND)) / 10]
    const isLong = corner === 1 || corner === 3
    const side = Array.from({ length: isLong ? 9 : 0 }, (_, i) => ({
      at: [from + step * (i + 1), y * (HIGH - inset)] as [number, number],
      way: [0, y] as [number, number],
    }))
    return [...arc, ...side]
  })
}

/** Its front or its back, as rows that are shorter where the corners are round. */
function side(mesh: Mesh, isBack: boolean) {
  const inset = SOFT
  const [wide, high, r] = [WIDE - inset, HIGH - inset, ROUND - inset]
  const steps = [0, 0.3, 1].map((n) => (1 - Math.cos((n * Math.PI) / 2)) * r)
  const ups = [
    ...steps.map((n) => -high + n),
    ...[-0.4, 0, 0.4].map((n) => n * high),
    ...steps.map((n) => high - n).reverse(),
  ]
  mesh.grid(12, ups.length - 1, (u, v) => {
    const y = ups[Math.round(v * (ups.length - 1))]
    const into = Math.max(0, Math.abs(y) - (high - r))
    const half = wide - r + Math.sqrt(Math.max(0, r * r - into * into))
    const x = (2 * u - 1) * half * (isBack ? -1 : 1)
    const n = facing(x, y)
    if (isBack)
      return [
        [x, y, bend(x, y) - THICK],
        [-n[0], -n[1], -n[2]],
        ...spotOf('card'),
        0.6,
      ]
    const [s, t] = onLabel((x / WIDE + 1) / 2, (1 - y / HIGH) / 2)
    return [[x, y, bend(x, y)], n, s, t]
  })
}

/** A piece of thick card in front of the jar. */
export function card(mesh: Mesh) {
  side(mesh, false)
  side(mesh, true)
  const [inner, outer] = [outline(SOFT), outline(0)]
  const count = outer.length
  const [u, v] = spotOf('card')
  // From the edge of its front, round the softened edge, to the back.
  mesh.grid(count, 3, (across, down) => {
    const row = Math.round(down * 3)
    const i = Math.round((1 - across) * count) % count
    const { at, way } = (row ? outer : inner)[i]
    const [x, y] = at
    const n = facing(x, y)
    const front = [0.8, 0.35, -0.1, -0.1][row]
    const flat = Math.sqrt(1 - front * front)
    return [
      [x, y, bend(x, y) - [0, SOFT, THICK * 0.6, THICK][row]],
      unit([
        way[0] * flat + n[0] * front,
        way[1] * flat + n[1] * front,
        n[2] * front,
      ]),
      ...([u, v, [1, 1, 0.9, 0.6][row]] as const),
    ]
  })
}
