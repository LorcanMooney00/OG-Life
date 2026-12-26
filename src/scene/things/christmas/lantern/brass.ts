import { place, STRIDE, type Mesh, type Point } from '../../../geometry'
import { add, tube } from '../../shapes'
import { block } from '../block'

export type Outline = [half: number, y: number][]
/** Old brass is dull, most of all its edges and thin beads, which would
 * otherwise shine in dots. */
export const DULL = 0.55
export const EDGES = 0.7

/** Four sides around the same outline, as a lathe would do for a round one. */
export function squared(mesh: Mesh, outline: Outline) {
  for (let side = 0; side < 4; side++)
    add(
      mesh,
      (m) =>
        m.grid(8, outline.length - 1, (u, v) => {
          const i = Math.round(v * (outline.length - 1))
          const [half, y] = outline[i]
          const [a, b] = [
            outline[Math.max(0, i - 1)],
            outline[i + 1] ?? outline[i],
          ]
          const [rise, run] = [b[1] - a[1], a[0] - b[0]]
          const long = Math.hypot(rise, run) || 1
          const x = (u * 2 - 1) * half
          // Beaten by hand, so it is not quite flat.
          const beaten = [
            Math.sin(x * 0.31 + y * 0.2),
            Math.sin(y * 0.4 - x * 0.17),
          ]
          const facing: Point = [
            beaten[0] * 0.08,
            run / long + beaten[1] * 0.08,
            rise / long,
          ]
          return [[x, y, half], facing, x / 90, y / 90]
        }),
      { to: place([0, 0, 0], 1, side * 90) },
    )
}

/** A plate with round edges, this far out and from one height to another. */
export const plate = (mesh: Mesh, half: number, low: number, high: number) =>
  block(mesh, [-half, low, -half], [half, high, half], {
    ...{ edges: EDGES, round: 2.2 },
  })

/** A thin round bar. */
export function bead(mesh: Mesh, line: Point[], radius: number) {
  const start = mesh.data.length
  tube(mesh, line, radius, 6)
  for (let i = start; i < mesh.data.length; i += STRIDE)
    mesh.data[i + 8] = EDGES
}
