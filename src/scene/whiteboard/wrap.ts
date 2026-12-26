import type { Mesh, Point } from '../geometry'
import type { Pair, Place } from '../room/outline'

/** Which way something goes at a spot, on the wall: along it, and across that. */
type Spot = { at: Pair; along: Pair; across: Pair }

/**
 * Adds what goes around a moulding like a sleeve. `cut` is what one sees of that from
 * its end, and `swell` how far the sleeve stands off it for each step along, which is an
 * outline of its own. `where` says where on the wall such a step is, that far across.
 */
export function wrap(
  mesh: Mesh,
  cut: Place[],
  swell: Place[],
  where: (along: number, across: number) => Spot,
  { z, grain }: { z: number; grain: number },
) {
  return mesh.grid(cut.length - 1, swell.length - 1, (u, v) => {
    const { at, way, far, open } = cut[Math.round(u * (cut.length - 1))]
    const step = swell[Math.round(v * (swell.length - 1))]
    const [along, more] = step.at
    const [ahead, up] = step.way
    // It stands out less to the front than to the side.
    const across = at[0] + more * way[0]
    const spot = where(along, across)
    const n = [0, 1].map(
      (i) => up * way[0] * spot.across[i] + ahead * spot.along[i],
    )
    return [
      [...spot.at, z + at[1] + 0.6 * more * way[1]],
      [...n, up * way[1]] as Point,
      along / grain,
      far / grain,
      open * step.open,
    ]
  })
}
