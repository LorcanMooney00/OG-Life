import { STRIDE, type Mesh } from '../geometry'

/** One of a mesh, as its `data` has it. */
export type Corner = ArrayLike<number>
/** How open it is. */
export type Light = (corner: Corner) => number

/** Between two that are not further from flat than this, one line will do. */
const FLAT = 0.03

/** A line so close to a corner goes through it, as a mesh is no more exact than that. */
const HAIR = 1e-5

/** How far along from one corner to the other each of these lines is. */
function along(p: Corner, q: Corner, lines: number[]) {
  const axis = q[0] !== p[0] ? 0 : q[1] !== p[1] ? 1 : q[2] !== p[2] ? 2 : 0
  const parts = [0]
  for (const at of lines) {
    const t = (at - p[axis]) / (q[axis] - p[axis])
    // A softened edge is shorter on its inner side, so ends can overrun.
    parts.push(t > HAIR ? (t < 1 - HAIR ? t : 1) : 0)
  }
  parts.push(1)
  return parts.sort((s, t) => s - t)
}

const between = (p: Corner, q: Corner, t: number) => {
  const all: number[] = []
  for (let n = 0; n < STRIDE; n++) all.push(p[n] + (q[n] - p[n]) * t)
  return all
}

/** Lays a flat face again as a grid, with corners on each of these lines. */
export function tile(
  mesh: Mesh,
  [a, b, c, d]: Corner[],
  across: number[],
  down: number[],
  light: Light,
) {
  const first = mesh.size
  const wide = across.length + 2
  // The same list for all of them, as there are thousands.
  const next: number[] = []
  /** Adds the corner that is so far from one to the other. */
  const lay = (p: Corner, q: Corner, t: number) => {
    for (let n = 0; n < STRIDE; n++) next[n] = p[n] + (q[n] - p[n]) * t
    next[8] = light(next)
    return mesh.copy(next)
  }
  const downs = along(a, d, down)
  const rows = downs.map((t) => {
    const [left, right] = [between(a, d, t), between(b, c, t)]
    const parts = along(left, right, across)
    for (const part of parts) lay(left, right, part)
    return parts
  })
  const { data } = mesh
  for (let i = 1; i < downs.length; i++) {
    if (downs[i] === downs[i - 1]) continue
    const [above, below] = [rows[i - 1], rows[i]]
    for (let j = 1; j < wide; j++) {
      if (above[j] === above[j - 1] && below[j] === below[j - 1]) continue
      const p = first + (i - 1) * wide + j - 1
      const s = p + wide
      const [q, r] = [p + 1, s + 1]
      const open = (corner: number) => data[corner * STRIDE + 8]
      if (Math.abs(open(p) - open(q) + open(r) - open(s)) < FLAT) {
        mesh.triangle(p, q, r)
        mesh.triangle(p, r, s)
        continue
      }
      // Where two edges meet, one diagonal would show, so go round a middle.
      const [from, to] = [p, r].map((n) => data.subarray(n * STRIDE))
      const m = lay(from, to, 0.5)
      mesh.triangle(m, p, q)
      mesh.triangle(m, q, r)
      mesh.triangle(m, r, s)
      mesh.triangle(m, s, p)
    }
  }
}
