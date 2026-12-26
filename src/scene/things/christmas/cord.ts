import type { Tone } from '../../bricks/palette'
import { STRIDE, type Mesh, type Point } from '../../geometry'
import { add, tube } from '../shapes'

const SIDES = 5

/** Points along a line, each as far from the next. */
function even(line: Point[], step: number) {
  const points = [line[0]]
  let left = step
  for (let i = 1; i < line.length; i++) {
    const [a, b] = [line[i - 1], line[i]]
    const long = Math.hypot(...b.map((n, axis) => n - a[axis]))
    let at = left
    for (; at <= long; at += step)
      points.push(a.map((n, axis) => n + (b[axis] - n) * (at / long)) as Point)
    left = at - long
  }
  return [...points, line.at(-1)!]
}

/** Twine along a line, with the shade between its two strands. */
export function cord(mesh: Mesh, line: Point[], radius: number, tone: Tone) {
  const start = mesh.data.length / STRIDE
  add(mesh, (m) => tube(m, even(line, radius * 2), radius, SIDES), { tone })
  for (let i = start; i < mesh.data.length / STRIDE; i++) {
    const step = Math.floor((i - start) / (SIDES + 1))
    const side = ((i - start) % (SIDES + 1)) / SIDES
    const strand = Math.sin((side * 2 + step * 0.3) * Math.PI * 2)
    mesh.data[i * STRIDE + 8] = 0.65 + 0.35 * strand
  }
  return mesh
}
