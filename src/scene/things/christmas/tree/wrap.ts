import { Mesh, type Point } from '../../../geometry'
import { PLAIN } from '../../../shaders'
import type { Part } from '../../shapes'

/** Its outline from the shelf up: how wide it is, how high, and how deep its
 * folds are there. */
const outline = [
  [31, 0, 0],
  [36, 1.5, 0],
  [39, 6, 0.01],
  [40, 12, 0.03],
  [38.5, 18, 0.05],
  [35, 24, 0.09],
  [29.5, 29.5, 0.14],
  [22, 34, 0.18],
  [18, 38, 0.2],
  [19.5, 42, 0.2],
  [25, 47, 0.22],
]
const ROWS = outline.length - 1
/** Only its front, since a shelf is never seen from behind. */
const ROUND = Math.PI * 1.16
/** How high the ribbon is. */
export const NECK = 38

/** How often the threads repeat, round it and up. */
const THREADS = [0.8, 0.13]

/** How far out the cloth is folded, from about -1 to 1. No two are alike. */
const fold = (turn: number) =>
  0.62 * Math.sin(turn * 8.3 + 0.9) + 0.38 * Math.sin(turn * 13.7 + 2.2)

/** Sacking around the roots, gathered under a ribbon. */
function sacking() {
  const at = (u: number, v: number): Point => {
    const turn = (u - 0.5) * ROUND
    const [wide, high, folds] = outline[Math.round(v * ROWS)]
    // Slumped a little to one side, as earth in a cloth does.
    const out = wide * (1 + folds * fold(turn) + 0.02 * Math.sin(turn * 2 + 1))
    const ragged = v > 0.99 ? 2 * Math.sin(turn * 7 + 1) : 0
    return [Math.sin(turn) * out, high + ragged, Math.cos(turn) * out]
  }
  return new Mesh().grid(38, ROWS, (u, v) => {
    const [a, b] = [at(u - 0.008, v), at(u + 0.008, v)]
    const below = at(u, Math.max(0, v - 1 / ROWS))
    const above = at(u, Math.min(1, v + 1 / ROWS))
    const [x0, y0, z0] = b.map((n, axis) => n - a[axis])
    const [x1, y1, z1] = above.map((n, axis) => n - below[axis])
    const n = [y0 * z1 - z0 * y1, z0 * x1 - x0 * z1, x0 * y1 - y0 * x1]
    const long = Math.hypot(...n) || 1
    const [, high, folds] = outline[Math.round(v * ROWS)]
    // Darker in its folds, and under the ribbon and the branches.
    const deep = (1 - fold((u - 0.5) * ROUND)) * folds * 1.9
    const open = Math.max(0.15, 1 - deep - 0.25 * (high / NECK) ** 4)
    return [
      at(u, v),
      n.map((m) => m / long) as Point,
      // As many threads up as across.
      ...([u * THREADS[0], (high / NECK) * THREADS[1], open] as const),
    ]
  })
}
/** What the little tree stands in: its roots, wrapped for a gift. */
export const wrap = (): Part => ({
  ...{ mesh: sacking(), kind: PLAIN, colour: '#a98a5e' },
  // Coarser than other cloth.
  grainScale: 1.6,
})
