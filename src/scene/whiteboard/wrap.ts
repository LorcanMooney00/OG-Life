import type { Mesh, Point } from '../geometry'
import type { Pair, Place } from '../room/outline'

/** Where something is on the wall, and which way it goes there: along, and across. */
export type Spot = { at: Pair; along: Pair; across: Pair }

/** Something that goes one way at the same height, from one end to the other. */
export const even = (from: number, to: number): Place[] =>
  [from, to].map((along) => ({
    at: [along, 0],
    way: [0, 1],
    far: along,
    open: 1,
  }))

/**
 * Adds what goes along like a rail, or around one like a sleeve. `cut` is what one sees
 * of it from its end, and `swell` how far it stands off that for each step along, which
 * is an outline of its own. `where` says where on the wall such a step is, that far
 * across, and `print` which part of a texture it gets.
 */
export function wrap(
  mesh: Mesh,
  cut: Place[],
  swell: Place[],
  where: (along: number, across: number) => Spot,
  print: (along: number, far: number) => Pair,
) {
  return mesh.grid(cut.length - 1, swell.length - 1, (u, v) => {
    const { at, way, far, open } = cut[Math.round(u * (cut.length - 1))]
    const step = swell[Math.round(v * (swell.length - 1))]
    const [along, more] = step.at
    const [ahead, up] = step.way
    const spot = where(along, at[0] + more * way[0])
    const n = [0, 1].map(
      (i) => up * way[0] * spot.across[i] + ahead * spot.along[i],
    )
    return [
      // It stands out less to the front than to the side.
      [...spot.at, at[1] + 0.6 * more * way[1]],
      [...n, up * way[1]] as Point,
      ...print(along, far),
      open * step.open,
    ]
  })
}
