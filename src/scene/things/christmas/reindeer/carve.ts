import type { Mesh } from '../../../geometry'
import { rim, type Limb } from './limb'
import { found, near } from './near'

type Carve = {
  sides?: number
  /** What it grows out of, and how round the corner between the two is. */
  joins?: Limb[]
  round?: number
  /** Where the heart of the tree was that it is cut from, to its side and up from its
   * middle: the rings go around that. */
  heart?: [side: number, up: number]
}
/** How large the picture of the wood is, along the grain and across. */
const GRAIN = [150, 60]

/** Cuts a limb out of the wood, so that it melts into whatever it grows from. */
export function carve(
  mesh: Mesh,
  limb: Limb,
  { sides = 12, joins = [], round = 8, heart = [-16, -24] }: Carve = {},
) {
  const rows = limb.length - 1
  mesh.weave(sides, rows, (u, v) => {
    const slice = limb[Math.round(v * rows)]
    const { spot, facing } = rim(slice, u * Math.PI * 2)
    let [x, y, z] = spot
    // Which way it faces, and how long that is.
    let [p, q, r] = facing
    let long = 1
    near(joins, x, y, z)
    const far = found.far / round
    if (Math.abs(far) < 1) {
      // Right in the corner the surface is as much that of the other one as its own.
      const much = 0.5 - 0.5 * far
      p += (found.x - p) * much
      q += (found.y - q) * much
      r += (found.z - r) * much
      long = Math.sqrt(p * p + q * q + r * r) || 1
      // And there the most is left of the wood.
      const lift =
        ((1 - Math.abs(far)) ** 2 * round) / Math.max(1, 4 * long * long)
      x += p * lift
      y += q * lift
      z += r * lift
    }
    // All of it is on the shelf.
    y = Math.max(0, y)
    const { at, side, up, on } = slice
    const [a, b, d] = [x - at[0], y - at[1], z - at[2]]
    const across = a * side[0] + b * side[1] + d * side[2] - heart[0]
    const rise = a * up[0] + b * up[1] + d * up[2] - heart[1]
    const ring = Math.sqrt(across * across + rise * rise)
    mesh.put(
      ...([x, y, z, p / long, q / long, r / long] as const),
      ...([on / GRAIN[0], ring / GRAIN[1], 1] as const),
    )
  })
}
