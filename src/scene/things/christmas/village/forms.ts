import { STRIDE, type Mesh, type Point } from '../../../geometry'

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

/** A small box with sharp edges and no back, as nobody ever sees that. */
export function block(mesh: Mesh, [l, b, f]: Point, [r, t, n]: Point) {
  const face = (from: Point, u: Point, v: Point, way: Point) =>
    mesh.grid(1, 1, (i, j) => [
      from.map((m, axis) => m + u[axis] * i + v[axis] * j) as Point,
      way,
      ...([0, 0] as const),
    ])
  const [wide, high, deep] = [r - l, t - b, n - f]
  face([l, b, n], [wide, 0, 0], [0, high, 0], [0, 0, 1])
  face([l, b, f], [0, 0, deep], [0, high, 0], [-1, 0, 0])
  face([r, b, n], [0, 0, -deep], [0, high, 0], [1, 0, 0])
  return face([l, t, n], [wide, 0, 0], [0, 0, -deep], [0, 1, 0])
}

/** Adds all of another mesh. */
export function copy(into: Mesh, from: Mesh) {
  const first = into.data.length / STRIDE
  for (const n of from.data) into.data.push(n)
  for (const n of from.corners) into.corners.push(n + first)
  return into
}
