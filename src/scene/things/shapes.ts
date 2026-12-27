import { spotOf, type Tone } from '../bricks/palette'
import { Mesh, STRIDE, type Matrix, type Point } from '../geometry'

/** Everything of one material on a thing. Sizes are for a 390-wide shelf. */
export type Part = {
  mesh: Mesh
  kind: number
  colour?: string
  /** What its colours are read from. A drawing of its own is made along with it. */
  art?: 'tones' | 'wood' | (() => HTMLCanvasElement)
  grainScale?: number
  /** Turned about its own middle, once it is known what time it is. */
  hand?: { at: Point; turnsADay: number }
  /** The middle of the ball that it snows in, if it is that snow. */
  snowsAt?: Point
  /** Light or shade that lies on the shelf, and stays there when the thing is lifted. */
  stays?: boolean
}

/** Adds what `draw` makes, in one tone and moved by `to`. */
export function add(
  mesh: Mesh,
  draw: (mesh: Mesh) => void,
  { tone, to }: { tone?: Tone; to?: Matrix } = {},
) {
  const start = mesh.data.length
  draw(mesh)
  const { data } = mesh
  if (to) move(data, start, to)
  if (tone === undefined) return mesh
  const spot = spotOf(tone, 'emerald')
  for (let i = start; i < data.length; i += STRIDE) {
    data[i + 6] = spot
    data[i + 7] = 0.5
  }
  return mesh
}

/** Moves every corner from `start` on, and turns the way it faces. It makes
 * nothing new for any of them, as there can be tens of thousands. */
export function move(data: Float32Array, start: number, m: Matrix) {
  for (let i = start; i < data.length; i += STRIDE) {
    const x = data[i]
    const y = data[i + 1]
    const z = data[i + 2]
    const p = data[i + 3]
    const q = data[i + 4]
    const r = data[i + 5]
    for (let j = 0; j < 3; j++) {
      data[i + j] = m[j] * x + m[4 + j] * y + m[8 + j] * z + m[12 + j]
      data[i + 3 + j] = m[j] * p + m[4 + j] * q + m[8 + j] * r
    }
  }
}

/** A smooth line through all of these. */
export function curve(points: Point[], steps = 6): Point[] {
  const line = points.slice(1).flatMap((to, i) => {
    const from = points[i]
    const before = points[i - 1] ?? from
    const after = points[i + 2] ?? to
    return Array.from({ length: steps }, (_, n) => {
      const t = n / steps
      return from.map((b, axis) => {
        const [a, c, d] = [before[axis], to[axis], after[axis]]
        const bend = 2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)
        return b + 0.5 * t * (c - a + t * bend)
      }) as Point
    })
  })
  return [...line, points.at(-1)!]
}

/** A round stem along a line. */
export function tube(mesh: Mesh, line: Point[], radius: number, sides = 6) {
  return mesh.grid(sides, line.length - 1, (u, v) => {
    const i = Math.round(v * (line.length - 1))
    const [a, b] = [line[Math.max(0, i - 1)], line[i + 1] ?? line[i]]
    const way = a.map((n, axis) => b[axis] - n)
    const long = Math.hypot(...way) || 1
    const [x, y, z] = way.map((n) => n / long)
    // Two ways across it, whichever way it goes.
    const flat = Math.hypot(x, y)
    const [over, up] = flat ? [x / flat, y / flat] : [1, 0]
    const [p, q] = [
      [up, -over, 0],
      [over * z, up * z, -flat],
    ]
    const [c, s] = [Math.cos(u * Math.PI * 2), Math.sin(u * Math.PI * 2)]
    const n = p.map((m, axis) => m * c + q[axis] * s) as Point
    return [line[i].map((m, axis) => m + n[axis] * radius) as Point, n, u, v]
  })
}

/** A heart-shaped leaf one long, up along y and facing z, folded along its rib. */
export function leaf(mesh: Mesh, to: Matrix, tones: [Tone, Tone]) {
  const at = (t: number, s: number): Point => {
    const wide = 0.46 * Math.sin(Math.PI * t ** 0.62) ** 0.85
    const out = Math.abs(s)
    return [
      s * wide,
      t - 0.13 * out * (1 - t) ** 4,
      0.3 * out * wide - 0.3 * t * t + 0.06 * Math.sin(t * 7) * out,
    ]
  }
  ;[-1, 1].forEach((side, i) =>
    add(
      mesh,
      (half) =>
        half.grid(3, 7, (u, v) => {
          const t = 0.004 + v * 0.99
          const s = side < 0 ? u - 1 : u
          const [p, a, b] = [at(t, s), at(t, s + 0.02), at(t + 0.005, s)]
          const [x0, y0, z0] = a.map((n, axis) => n - p[axis])
          const [x1, y1, z1] = b.map((n, axis) => n - p[axis])
          const n = [y0 * z1 - z0 * y1, z0 * x1 - x0 * z1, x0 * y1 - y0 * x1]
          const long = Math.hypot(...n) || 1
          return [p, n.map((m) => m / long) as Point, 0, 0]
        }),
      { tone: tones[i], to },
    ),
  )
}
