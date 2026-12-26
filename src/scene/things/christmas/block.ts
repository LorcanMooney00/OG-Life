import type { Mesh, Point } from '../../geometry'

type Options = {
  /** How far its edges are rounded. */
  round?: number
  /** Into how many pieces each way it is cut, for light that changes along it. */
  cells?: Point
  /** How much light gets to its edges. */
  edges?: number
  /** How far its surface is tilted at a spot, for paper that is not quite flat. */
  uneven?: (at: Point) => number
}

/** Once round each end, and evenly in between. */
const cuts = (half: number, round: number, cells: number) => [
  -half,
  ...Array.from(
    { length: cells + 1 },
    (_, i) => (half - round) * ((2 * i) / cells - 1),
  ),
  half,
]

/** A block with round edges, for whatever is packed, cast or sawn. */
export function block(
  mesh: Mesh,
  from: Point,
  to: Point,
  { round = 2, cells = [1, 1, 1], edges = 1, uneven }: Options = {},
) {
  const middle = from.map((n, i) => (n + to[i]) / 2)
  const half = from.map((n, i) => (to[i] - n) / 2)
  const lines = half.map((n, i) => cuts(n, round, cells[i]))
  for (const axis of [0, 1, 2])
    for (const way of [-1, 1]) {
      const [a, b] = [(axis + 1) % 3, (axis + 2) % 3]
      const [across, up] = [lines[a], lines[b]]
      mesh.grid(across.length - 1, up.length - 1, (u, v) => {
        const spot: Point = [0, 0, 0]
        spot[axis] = way * half[axis]
        spot[a] = across[Math.round(u * (across.length - 1))]
        spot[b] = up[Math.round(v * (up.length - 1))]
        const inner = spot.map((n, i) =>
          Math.max(round - half[i], Math.min(half[i] - round, n)),
        )
        const out = spot.map((n, i) => n - inner[i])
        const long = Math.hypot(...out)
        const at = inner.map(
          (n, i) => middle[i] + n + (out[i] / long) * round,
        ) as Point
        const facing = out.map((n) => n / long) as Point
        if (uneven) {
          facing[a] += uneven(at)
          facing[b] += uneven([at[1], at[2], at[0]])
        }
        // Along its longest side, as metal is drawn and brushed that way.
        const [s, t] = half[a] > half[b] ? [a, b] : [b, a]
        const open = long > round * 1.01 ? edges : 1
        return [at, facing, at[s] / 90, at[t] / 90, open]
      })
    }
  return mesh
}
