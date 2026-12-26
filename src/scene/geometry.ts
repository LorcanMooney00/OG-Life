import { Numbers } from './numbers'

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
  /** Each box and where its corners begin, to work out the light around them. */
  boxes: { from: Point; to: Point; start: number }[] = []
  private numbers = new Numbers((size) => new Float32Array(size))
  private order = new Numbers((size) => new Uint32Array(size))

  /** All spots so far, with `STRIDE` numbers for each. */
  get data() {
    return this.numbers.all
  }
  /** The corners of each triangle, counted along `data`. Curves share theirs. */
  get corners() {
    return this.order.all
  }
  /** How many spots there are. */
  get size() {
    return this.numbers.length / STRIDE
  }

  /** Adds a spot that faces along p, q, r, and says which one it is. The numbers come
   * one by one, as there are far too many spots to make a list for each. */
  put(
    x: number,
    y: number,
    z: number,
    p: number,
    q: number,
    r: number,
    u: number,
    v: number,
    open: number,
  ) {
    const at = this.numbers.more(STRIDE)
    const { block } = this.numbers
    block[at] = x
    block[at + 1] = y
    block[at + 2] = z
    block[at + 3] = p
    block[at + 4] = q
    block[at + 5] = r
    block[at + 6] = u
    block[at + 7] = v
    block[at + 8] = open
    return at / STRIDE
  }

  /** The same for one that is in the `data` of another mesh, from there on. */
  copy(data: ArrayLike<number>, from = 0) {
    const at = this.numbers.more(STRIDE)
    const { block } = this.numbers
    for (let i = 0; i < STRIDE; i++) block[at + i] = data[from + i]
    return at / STRIDE
  }

  /** Takes a spot as the next corner of a triangle. */
  corner(spot: number) {
    const at = this.order.more(1)
    this.order.block[at] = spot
  }
  triangle(a: number, b: number, c: number) {
    this.corner(a)
    this.corner(b)
    this.corner(c)
  }
  vertex(p: Point, n: Point, u: number, v: number, open = 1) {
    this.corner(this.put(p[0], p[1], p[2], n[0], n[1], n[2], u, v, open))
  }

  /** Adds all of another one. */
  join({ data, corners }: Mesh) {
    const { numbers, size } = this
    const start = numbers.more(data.length)
    numbers.block.set(data, start)
    for (let i = 0; i < corners.length; i++) this.corner(corners[i] + size)
  }

  /** Becomes the same as another one, but for its boxes. */
  become({ numbers, order }: Mesh) {
    this.numbers = numbers
    this.order = order
  }

  /** Rows of spots, joined by triangles. `spot` puts each of them, one after another. */
  weave(columns: number, rows: number, spot: (u: number, v: number) => void) {
    const first = this.size
    this.numbers.expect((rows + 1) * (columns + 1) * STRIDE)
    this.order.expect(rows * columns * 6)
    for (let row = 0; row <= rows; row++)
      for (let col = 0; col <= columns; col++) spot(col / columns, row / rows)
    for (let row = 0; row < rows; row++)
      for (let col = 0; col < columns; col++) {
        const a = first + row * (columns + 1) + col
        const b = a + columns + 1
        this.triangle(a, a + 1, b + 1)
        this.triangle(a, b + 1, b)
      }
    return this
  }

  /** The same with a list for each spot, for what is made only once. */
  grid(
    columns: number,
    rows: number,
    at: (u: number, v: number) => [Point, Point, number, number, number?],
  ) {
    return this.weave(columns, rows, (across, down) => {
      const [p, n, u, v, open = 1] = at(across, down)
      this.put(p[0], p[1], p[2], n[0], n[1], n[2], u, v, open)
    })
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
    this.numbers.expect(count * 24 * STRIDE)
    this.order.expect(count * 24)
    // The ways it faces are turned beforehand, as a book that opens has its boards made
    // again for every picture.
    const facing = (x: number, y: number, z: number) => turn([x, y, z], true)
    const put = ([x, y]: Corner, z: number, n: Point, side?: number) => {
      const [u, v] = strata && side !== undefined ? [side, z] : uv(x, y)
      this.vertex(turn([x, y, z]), n, u, v)
    }
    const middle = inner.reduce<Corner>(
      (m, p) => [m[0] + p[0] / count, m[1] + p[1] / count],
      [0, 0],
    )
    const top = facing(0, 0, 1)
    const under = facing(0, 0, -1)
    for (let i = 0; i < count; i++) {
      const j = (i + 1) % count
      const [a, b, c, d] = [outer[i], outer[j], inner[i], inner[j]]
      const length = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1
      const nx = (b[1] - a[1]) / length
      const ny = (a[0] - b[0]) / length
      const n = facing(nx, ny, 0)
      const r = Math.SQRT1_2
      const up = facing(nx * r, ny * r, r)
      const down = facing(nx * r, ny * r, -r)
      const s = Math.abs(nx) > Math.abs(ny) ? 1 : 0
      put(middle, z1, top)
      put(c, z1, top)
      put(d, z1, top)
      put(middle, z0, under)
      put(d, z0, under)
      put(c, z0, under)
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
        put(p, zp, normal, p[s])
        put(q, zp, normal, q[s])
        put(f, ze, n2, f[s])
        put(p, zp, normal, p[s])
        put(f, ze, n2, f[s])
        put(e, ze, n2, e[s])
      }
      band(a, b, z0 + soft, a, b, z1 - soft, n, n)
      band(a, b, z1 - soft, c, d, z1, up, top)
      band(c, d, z0, a, b, z0 + soft, under, down)
    }
    return this
  }

  /** A box measured in the scene's own units, with wood running along it. */
  box(from: Point, to: Point, soft: number, grain: number, shift = 0) {
    const start = this.size * STRIDE
    this.boxes.push({ from, to, start })
    this.slab(
      (i) => rectangle(from[0], from[1], to[0], to[1], i),
      from[2],
      to[2],
      soft,
      (x, y) => [x, y],
    )
    const upright = to[1] - from[1] > to[0] - from[0]
    const d = this.data
    for (let i = start; i < d.length; i += STRIDE) {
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
  // One by one, as lists of them would be thrown away for each thing in each picture.
  const rad = Math.PI / 180
  const sx = Math.sin(turnX * rad)
  const cx = Math.cos(turnX * rad)
  const sy = Math.sin(turnY * rad)
  const cy = Math.cos(turnY * rad)
  const sz = Math.sin(turnZ * rad)
  const cz = Math.cos(turnZ * rad)
  const m = new Float32Array(16)
  m[0] = scale * (cz * cy - sz * sx * sy)
  m[1] = scale * (sz * cy + cz * sx * sy)
  m[2] = scale * (-cx * sy)
  m[4] = scale * (-sz * cx)
  m[5] = scale * (cz * cx)
  m[6] = scale * sx
  m[8] = scale * (cz * sy + sz * sx * cy)
  m[9] = scale * (sz * sy - cz * sx * cy)
  m[10] = scale * (cx * cy)
  m[12] = x
  m[13] = y
  m[14] = z
  m[15] = 1
  return m
}

export function apply(m: Matrix, [x, y, z]: Point): Point {
  return [0, 1, 2].map(
    (i) => m[i] * x + m[4 + i] * y + m[8 + i] * z + m[12 + i],
  ) as Point
}
