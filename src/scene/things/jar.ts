import { Mesh, place, STRIDE, type Matrix, type Point } from '../geometry'
import { BRICK } from '../kinds'
import { jarArt, onLabel, spotOf, type Plain } from './jar/art'
import { add, tube, type Part } from './shapes'
import type { Thing } from './thing'

type Outline = [radius: number, high: number][]

/** How much of the row it takes up, like how thick a book is, and how high it is with its
 * pens. */
export const JAR = { wide: 70, high: 196 }
/** From its middle to its side, and up to its rim. */
const ROUND = 31
const RIM = 98
/** Half as wide and as high as the label is, and where its middle hangs. */
const LABEL = [33.5, 14.8]
const HANGS: Point = [0, 46, ROUND + 2.6]
const ASKEW = 2.5

const outside: Outline = [
  [0, 0],
  [27, 0],
  [29.5, 1.5],
  [30.6, 5],
  [ROUND, 12],
  [ROUND, 50],
  [ROUND, RIM - 6],
]
const rim: Outline = [
  [ROUND, RIM - 6],
  [ROUND + 1.4, RIM - 4],
  [ROUND + 1.8, RIM - 1.6],
  [ROUND + 0.8, RIM],
  [ROUND - 1.4, RIM],
  [ROUND - 2.4, RIM - 3],
]
const inside: Outline = [
  [ROUND - 2.4, RIM - 3],
  [ROUND - 2.4, 62],
  [0, 62],
]

/** A pen from its foot to the end of its cap, which is up. */
const LONG = 178
const MOUTH = 116
const body: Outline = [
  [6.8, 0],
  [7.4, MOUTH - 12],
]
const band: Outline = [
  [7.5, MOUTH - 12],
  [7.5, MOUTH - 5],
]
const neck: Outline = [
  [7.4, MOUTH - 5],
  [7.4, MOUTH],
]
const cap: Outline = [
  [7.4, MOUTH],
  [9, MOUTH + 0.4],
  [9.2, MOUTH + 2],
  [9.1, MOUTH + 26],
  [8.3, LONG - 7],
  [7.4, LONG - 2],
  [5.4, LONG],
  [0, LONG],
]

/** Where the foot of each is, where it leans to, and how far round its clip is. */
const pens: { ink: Plain; from: Point; to: Point; clip: number }[] = [
  { ink: 'black', from: [9, 8, -8], to: [-9, 180, -17], clip: 60 },
  { ink: 'green', from: [-9, 8, -3], to: [22, 176, -7], clip: 25 },
  { ink: 'blue', from: [11, 8, 5], to: [-24, 174, 5], clip: -30 },
  { ink: 'red', from: [-4, 8, 9], to: [3, 170, 17], clip: 40 },
]

/** Adds what `draw` makes in one plain colour. */
function painted(
  mesh: Mesh,
  colour: Plain,
  draw: (mesh: Mesh) => void,
  to?: Matrix,
) {
  const start = mesh.data.length
  add(mesh, draw, { to })
  const [u, v] = spotOf(colour)
  const { data } = mesh
  for (let i = start; i < data.length; i += STRIDE) {
    data[i + 6] = u
    data[i + 7] = v
  }
}

const turned = (mesh: Mesh, colour: Plain, line: Outline, to?: Matrix) =>
  painted(mesh, colour, (m) => m.lathe(line, 0, 0, 0, to ? 20 : 48), to)

/** A jar with pens for the board, and a label tied to it that says what is on that. */
export function jar(): Part[] {
  const mesh = new Mesh()
  turned(mesh, 'enamel', outside)
  turned(mesh, 'rim', rim)
  turned(mesh, 'inside', inside)
  for (const { ink, from, to, clip } of pens) {
    const [x, y, z] = to.map((n, axis) => n - from[axis])
    const turnZ = (Math.atan2(-x, y) * 180) / Math.PI
    const turnX = (Math.asin(z / Math.hypot(x, y, z)) * 180) / Math.PI
    const lean = place(from, 1, 0, turnX, turnZ)
    turned(mesh, 'white', body, lean)
    turned(mesh, ink, band, lean)
    turned(mesh, 'white', neck, lean)
    turned(mesh, ink, cap, lean)
    const [out, over] = [Math.sin, Math.cos].map((f) =>
      f((clip * Math.PI) / 180),
    )
    const along = [
      [8, LONG - 5],
      [11, LONG - 8],
      [11.2, LONG - 24],
      [10.4, LONG - 42],
    ].map(([r, high]): Point => [r * out, high, r * over])
    painted(mesh, ink, (m) => tube(m, along, 1.5, 8), lean)
  }
  label(mesh)
  return [{ mesh, kind: BRICK, art: jarArt }]
}

/** It hangs from twine round the jar, a little askew. */
function label(mesh: Mesh) {
  const [wide, high] = LABEL
  const neck = Array.from({ length: 41 }, (_, i): Point => {
    const a = (i / 40) * 2 * Math.PI
    return [(ROUND + 0.8) * Math.sin(a), 78, (ROUND + 0.8) * Math.cos(a)]
  })
  painted(mesh, 'twine', (m) => tube(m, neck, 1.1))
  const [, middle, front] = HANGS
  for (const side of [-1, 1])
    painted(mesh, 'twine', (m) =>
      tube(
        m,
        [
          [side * 2, 78, ROUND + 1.4],
          [side * 13, middle + high + 5, front - 0.4],
          [side * 19, middle + high - 3, front + 0.9],
        ],
        0.9,
      ),
    )
  const to = place(HANGS, 1, 0, 0, ASKEW)
  // Its edge, a hair larger than what is written on.
  painted(
    mesh,
    'card',
    (m) =>
      m.grid(1, 1, (u, v) => [
        [(2 * u - 1) * (wide + 0.5), (2 * v - 1) * (high + 0.5), -0.6],
        [0, 0, 1],
        0,
        0,
      ]),
    to,
  )
  add(
    mesh,
    (m) =>
      m.grid(8, 2, (u, v) => {
        const x = 2 * u - 1
        // Card that has bent a little round the jar.
        const bend = -1.4 * x * x
        const n = Math.hypot(2.8 * x, wide)
        const [s, t] = onLabel(u, 1 - v)
        return [
          [x * wide, (2 * v - 1) * high, bend + 1.4],
          [(2.8 * x) / n, 0, wide / n],
          s,
          t,
        ]
      }),
    { to },
  )
}

/** It stands at the end of the row of books, on the side that the board is on, all year
 * round. */
export const markers: Record<string, Thing> = {
  markers: {
    ...{ make: jar, places: ({ jar }) => [jar], size: 1, lifts: true },
    ...{ room: [46, JAR.high, 0], foot: [ROUND, RIM, ROUND] },
  },
}
