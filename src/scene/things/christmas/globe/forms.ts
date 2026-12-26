import { STRIDE, type Matrix, type Mesh, type Point } from '../../../geometry'
import { add } from '../../shapes'
import { columnOf, type Paint } from './colours'

/** Adds what `draw` makes, in one colour. What shines by itself is `bright`, and
 * no other light is worked out for it. */
export function paint(
  mesh: Mesh,
  colour: Paint,
  draw: (mesh: Mesh) => void,
  { to, bright }: { to?: Matrix; bright?: number } = {},
) {
  const start = mesh.data.length
  add(mesh, draw, { to })
  const { data } = mesh
  const column = columnOf(colour)
  for (let i = start; i < data.length; i += STRIDE) {
    data[i + 6] = column
    data[i + 7] = bright === undefined ? 0 : 1
    if (bright !== undefined) data[i + 8] *= bright
  }
  return mesh
}

/** A sheet bent into any shape, which works out by itself which way it faces. */
export function skin(
  mesh: Mesh,
  [columns, rows]: [number, number],
  at: (u: number, v: number) => Point,
  open: (u: number, v: number) => number = () => 1,
) {
  const near = 0.004
  return mesh.grid(columns, rows, (u, v) => {
    // A step back at the far edges, so that no step leaves the sheet.
    const [i, j] = [u > 0.5 ? -near : near, v > 0.5 ? -near : near]
    const spot = at(u, v)
    const [x, y, z] = spot
    const [a, b, c] = at(u + i, v)
    const [d, e, f] = at(u, v + j)
    const [x0, y0, z0] = [(a - x) / i, (b - y) / i, (c - z) / i]
    const [x1, y1, z1] = [(d - x) / j, (e - y) / j, (f - z) / j]
    const n = [y0 * z1 - z0 * y1, z0 * x1 - x0 * z1, x0 * y1 - y0 * x1]
    const long = Math.hypot(n[0], n[1], n[2]) || 1
    return [
      spot,
      [n[0] / long, n[1] / long, n[2] / long],
      ...([0, 0, open(u, v)] as const),
    ]
  })
}

/** A flat piece from one corner along two edges, cut into cells for the light
 * that changes over it. */
export function flat(
  mesh: Mesh,
  from: Point,
  [across, up]: [across: Point, up: Point],
  [columns, rows]: [number, number] = [1, 1],
  open: (u: number, v: number) => number = () => 1,
) {
  const [a, b, c] = across
  const [d, e, f] = up
  const n = [b * f - c * e, c * d - a * f, a * e - b * d]
  const long = Math.hypot(n[0], n[1], n[2]) || 1
  const facing: Point = [n[0] / long, n[1] / long, n[2] / long]
  return mesh.grid(columns, rows, (u, v) => [
    [from[0] + a * u + d * v, from[1] + b * u + e * v, from[2] + c * u + f * v],
    facing,
    ...([0, 0, open(u, v)] as const),
  ])
}

/** A small box with sharp edges. */
export function box(mesh: Mesh, [l, b, f]: Point, [r, t, n]: Point) {
  const [wide, high, deep] = [r - l, t - b, n - f]
  flat(
    mesh,
    [l, b, n],
    [
      [wide, 0, 0],
      [0, high, 0],
    ],
  )
  flat(
    mesh,
    [l, b, f],
    [
      [0, 0, deep],
      [0, high, 0],
    ],
  )
  flat(
    mesh,
    [r, b, n],
    [
      [0, 0, -deep],
      [0, high, 0],
    ],
  )
  flat(
    mesh,
    [l, t, n],
    [
      [wide, 0, 0],
      [0, 0, -deep],
    ],
  )
  return flat(
    mesh,
    [l, b, f],
    [
      [wide, 0, 0],
      [0, 0, deep],
    ],
  )
}

/** A beam from one spot to another, square and this thick. */
export function bar(mesh: Mesh, a: Point, b: Point, thick: number) {
  const way = [b[0] - a[0], b[1] - a[1], b[2] - a[2]]
  const long = Math.hypot(way[0], way[1], way[2]) || 1
  const [x, y, z] = way.map((n) => n / long)
  // Two ways across it, one of them level unless it stands upright.
  const level = Math.hypot(x, z)
  const p: Point = level > 0.01 ? [z / level, 0, -x / level] : [1, 0, 0]
  const q: Point = [
    y * p[2] - z * p[1],
    z * p[0] - x * p[2],
    x * p[1] - y * p[0],
  ]
  const half = thick / 2
  for (const [m, n, s] of [
    [p, q, 1],
    [q, p, 1],
    [p, q, -1],
    [q, p, -1],
  ] as const) {
    const facing = n.map((k) => k * s) as Point
    mesh.grid(1, 1, (u, v) => {
      const [e, o] = [v ? b : a, (u * 2 - 1) * half]
      const spot = e.map((k, i) => k + m[i] * o + facing[i] * half) as Point
      return [spot, facing, 0, 0]
    })
  }
  return mesh
}

/** Adds only what faces the reader, wherever they look from, to `into`. */
export function seen({ data, corners }: Mesh, into: Mesh) {
  /** Where each corner is in there by now, or 0 if nothing needs it so far. */
  const moved = new Uint32Array(data.length / STRIDE)
  let count = into.data.length / STRIDE
  for (let i = 0; i < corners.length; i += 3) {
    let [x, y, z] = [0, 0, 0]
    for (let j = 0; j < 3; j++) {
      const at = corners[i + j] * STRIDE
      x += data[at + 3]
      y += data[at + 4]
      z += data[at + 5]
    }
    // The furthest to either side, and up and down, that the globe is seen from.
    const most =
      z + Math.max(-0.05 * x, 0.5 * x) + Math.max(-0.25 * y, 0.45 * y)
    if (most <= 0) continue
    for (let j = 0; j < 3; j++) {
      const old = corners[i + j]
      if (!moved[old]) {
        const at = old * STRIDE
        for (let k = at; k < at + STRIDE; k++) into.data.push(data[k])
        // Counted from 1.
        moved[old] = ++count
      }
      into.corners.push(moved[old] - 1)
    }
  }
  return into
}
