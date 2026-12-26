export type Point = [number, number, number]

/** The same way, but one long. */
export function unit([x, y, z]: Point): Point {
  const long = Math.hypot(x, y, z) || 1
  return [x / long, y / long, z / long]
}

/** The way that is square to both. */
export const cross = ([a, b, c]: Point, [x, y, z]: Point): Point => [
  b * z - c * y,
  c * x - a * z,
  a * y - b * x,
]
type Corner = [x: number, y: number]

/** Position, normal, texture position and how open the spot is to light. */
export const STRIDE = 9

/** Collects triangles in memory. One book is only a few hundred of them. */
export class Mesh {
  data: number[] = []
  /** The corners of each triangle, counted along `data`. Curves share theirs. */
  corners: number[] = []
  /** Each box and where its corners begin, to work out the light around them. */
  boxes: { from: Point; to: Point; start: number }[] = []

  vertex(p: Point, n: Point, u: number, v: number, open = 1) {
    this.corners.push(this.data.length / STRIDE)
    this.data.push(...p, ...n, u, v, open)
  }

  grid(
    columns: number,
    rows: number,
    at: (u: number, v: number) => [Point, Point, number, number, number?],
  ) {
    const first = this.data.length / STRIDE
    for (let row = 0; row <= rows; row++)
      for (let col = 0; col <= columns; col++) {
        const [p, n, u, v, open = 1] = at(col / columns, row / rows)
        // One by one, as there are tens of thousands of these.
        this.data.push(p[0], p[1], p[2], n[0], n[1], n[2], u, v, open)
      }
    for (let row = 0; row < rows; row++)
      for (let col = 0; col < columns; col++) {
        const a = first + row * (columns + 1) + col
        const b = a + columns + 1
        this.corners.push(a, a + 1, b + 1, a, b + 1, b)
      }
    return this
  }

  /** A flat sheet facing the reader. */
  sheet(x0: number, y0: number, x1: number, y1: number, z: number, uv = 0) {
    return this.grid(1, 1, (u, v) => {
      const x = x0 + (x1 - x0) * u
      const y = y0 + (y1 - y0) * v
      return [[x, y, z], [0, 0, 1], uv ? x / uv : u, uv ? y / uv : 1 - v]
    })
  }

  /** A block with softened edges. `strata` makes side textures run along z. */
  slab(
    outline: (inset: number) => Corner[],
    z0: number,
    z1: number,
    soft: number,
    uv: (x: number, y: number) => Corner,
    turn: (p: Point, normal?: boolean) => Point = (p) => p,
    strata = false,
  ) {
    const outer = outline(0)
    const inner = outline(soft)
    const count = outer.length
    const put = (p: Point, n: Point, side?: number) => {
      const [u, v] =
        strata && side !== undefined ? [side, p[2]] : uv(p[0], p[1])
      this.vertex(turn(p), turn(n, true), u, v)
    }
    const middle = inner.reduce(
      (m, p) => [m[0] + p[0] / count, m[1] + p[1] / count],
      [0, 0],
    )
    for (let i = 0; i < count; i++) {
      const j = (i + 1) % count
      const [a, b, c, d] = [outer[i], outer[j], inner[i], inner[j]]
      const length = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1
      const nx = (b[1] - a[1]) / length
      const ny = (a[0] - b[0]) / length
      const n: Point = [nx, ny, 0]
      const r = Math.SQRT1_2
      const up: Point = [nx * r, ny * r, r]
      const down: Point = [nx * r, ny * r, -r]
      const top: Point = [0, 0, 1]
      const under: Point = [0, 0, -1]
      const s = Math.abs(nx) > Math.abs(ny) ? 1 : 0
      const along = (p: Corner) => p[s]
      put([middle[0], middle[1], z1], top)
      put([...c, z1], top)
      put([...d, z1], top)
      put([middle[0], middle[1], z0], under)
      put([...d, z0], under)
      put([...c, z0], under)
      const band = (
        p: Corner,
        q: Corner,
        zp: number,
        e: Corner,
        f: Corner,
        ze: number,
        normal: Point,
        n2: Point,
      ) => {
        put([...p, zp], normal, along(p))
        put([...q, zp], normal, along(q))
        put([...f, ze], n2, along(f))
        put([...p, zp], normal, along(p))
        put([...f, ze], n2, along(f))
        put([...e, ze], n2, along(e))
      }
      band(a, b, z0 + soft, a, b, z1 - soft, n, n)
      band(a, b, z1 - soft, c, d, z1, up, top)
      band(c, d, z0, a, b, z0 + soft, under, down)
    }
    return this
  }

  /** A box measured in the scene's own units, with wood running along it. */
  box(from: Point, to: Point, soft: number, grain: number, shift = 0) {
    const start = this.data.length
    this.boxes.push({ from, to, start })
    this.slab(
      (i) => rectangle(from[0], from[1], to[0], to[1], i),
      from[2],
      to[2],
      soft,
      (x, y) => [x, y],
    )
    const upright = to[1] - from[1] > to[0] - from[0]
    for (let i = start; i < this.data.length; i += STRIDE) {
      const d = this.data
      const [x, y, z] = [d[i], d[i + 1], d[i + 2]]
      const deep = Math.abs(d[i + (upright ? 3 : 4)]) > 0.8
      const across = deep ? -z : upright ? x : y
      d[i + 6] = (upright ? y : x) / grain + shift
      d[i + 7] = (across / grain) * 1.6 + shift
    }
    return this
  }

  /** Spin a profile of [radius, height] pairs, like a pot on a wheel. */
  lathe(profile: Corner[], x: number, y: number, z: number, steps = 40) {
    return this.grid(steps, profile.length - 1, (u, v) => {
      const i = Math.round(v * (profile.length - 1))
      const [r, h] = profile[i]
      const before = profile[Math.max(0, i - 1)]
      const after = profile[Math.min(profile.length - 1, i + 1)]
      const run = after[1] - before[1]
      const rise = before[0] - after[0]
      const length = Math.hypot(run, rise) || 1
      const a = u * Math.PI * 2
      return [
        [x + r * Math.sin(a), y + h, z + r * Math.cos(a)],
        [
          (Math.sin(a) * run) / length,
          rise / length,
          (Math.cos(a) * run) / length,
        ],
        u,
        v,
      ]
    })
  }
}

/** Anticlockwise, with optional rounding on the two right-hand corners. */
export function rectangle(
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  inset: number,
  round = 0,
): Corner[] {
  const [l, b, r, t] = [x0 + inset, y0 + inset, x1 - inset, y1 - inset]
  const c = Math.max(0, round - inset)
  if (!c)
    return [
      [l, b],
      [r, b],
      [r, t],
      [l, t],
    ]
  const arc = (cx: number, cy: number, from: number) =>
    Array.from({ length: 5 }, (_, i): Corner => {
      const a = from + (i / 4) * (Math.PI / 2)
      return [cx + c * Math.cos(a), cy + c * Math.sin(a)]
    })
  return [
    [l, b],
    ...arc(r - c, b + c, -Math.PI / 2),
    ...arc(r - c, t - c, 0),
    [l, t],
  ]
}

export type Matrix = Float32Array

/** Scale, then turn about y, x and z, then move. Angles are in degrees. */
export function place(
  [x, y, z]: Point,
  scale = 1,
  turnY = 0,
  turnX = 0,
  turnZ = 0,
): Matrix {
  const rad = Math.PI / 180
  const [sy, cy] = [Math.sin(turnY * rad), Math.cos(turnY * rad)]
  const [sx, cx] = [Math.sin(turnX * rad), Math.cos(turnX * rad)]
  const [sz, cz] = [Math.sin(turnZ * rad), Math.cos(turnZ * rad)]
  const s = scale
  return new Float32Array([
    s * (cz * cy - sz * sx * sy),
    s * (sz * cy + cz * sx * sy),
    s * (-cx * sy),
    0,
    s * (-sz * cx),
    s * (cz * cx),
    s * sx,
    0,
    s * (cz * sy + sz * sx * cy),
    s * (sz * sy - cz * sx * cy),
    s * (cx * cy),
    0,
    x,
    y,
    z,
    1,
  ])
}

export function apply(m: Matrix, [x, y, z]: Point): Point {
  return [0, 1, 2].map(
    (i) => m[i] * x + m[4 + i] * y + m[8 + i] * z + m[12 + i],
  ) as Point
}
