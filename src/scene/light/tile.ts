import { STRIDE, type Mesh } from '../geometry'

export type Corner = number[]
/** How open a corner of a mesh is, which begins there in its data. */
export type Light = (data: number[], at: number) => number

/** Between two that are not further from flat than this, one line will do. */
const FLAT = 0.03

/** How far along from one corner to the other each of these lines is. */
function along(p: Corner, q: Corner, lines: number[]) {
  const axis = q[0] !== p[0] ? 0 : q[1] !== p[1] ? 1 : q[2] !== p[2] ? 2 : 0
  const parts = [0]
  for (const at of lines) {
    const t = (at - p[axis]) / (q[axis] - p[axis])
    // A softened edge is shorter on its inner side, so ends can overrun.
    parts.push(t > 0 ? (t < 1 ? t : 1) : 0)
  }
  parts.push(1)
  return parts.sort((s, t) => s - t)
}

const between = (p: Corner, q: Corner, t: number) => {
  const all: Corner = []
  for (let n = 0; n < STRIDE; n++) all.push(p[n] + (q[n] - p[n]) * t)
  return all
}

/** Lays a flat face again as a grid, with corners on each of these lines. */
export function tile(
  { data, corners }: Pick<Mesh, 'data' | 'corners'>,
  [a, b, c, d]: Corner[],
  across: number[],
  down: number[],
  light: Light,
) {
  const first = data.length / STRIDE
  const wide = across.length + 2
  const downs = along(a, d, down)
  const rows = downs.map((t) => {
    const [left, right] = [between(a, d, t), between(b, c, t)]
    const parts = along(left, right, across)
    for (const part of parts) {
      for (let n = 0; n < STRIDE; n++)
        data.push(left[n] + (right[n] - left[n]) * part)
      const at = data.length - STRIDE
      data[at + 8] = light(data, at)
    }
    return parts
  })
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
        corners.push(p, q, r, p, r, s)
        continue
      }
      // Where two edges meet, one diagonal would show, so go round a middle.
      const at = data.length
      for (let n = 0; n < STRIDE; n++) {
        const [from, to] = [data[p * STRIDE + n], data[r * STRIDE + n]]
        data.push(from + (to - from) * 0.5)
      }
      data[at + 8] = light(data, at)
      const m = at / STRIDE
      corners.push(m, p, q, m, q, r, m, r, s, m, s, p)
    }
  }
}
