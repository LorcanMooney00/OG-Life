import type { Mesh } from '../../geometry'

/** Half as wide as the case is, from where to where it goes up, and half as deep. */
export const WIDE = 98
export const [LOW, HIGH] = [9, 146]
const DEEP = 37
/** How far its corners are rounded, above and below, and its edge at the front. */
export const [OVER, UNDER] = [38, 24]
const SOFT = 8
/** How thick its sides are, and how far to the front what is in the opening goes. */
export const THICK = 10
export const FRONT = DEEP - 6
/** After how much of it the picture of the wood begins anew, across the grain. */
const GRAIN = 520

/** A spot on the edge of the case as seen from the front, the way it faces, and how far
 * along that edge it is. */
type Edge = { x: number; y: number; way: [x: number, y: number]; far: number }

/** Once around, from the middle of its underside to the right and up. */
function around(): Edge[] {
  const spots: Omit<Edge, 'far'>[] = []
  const straight = (x: number, y: number, way: Edge['way']) =>
    spots.push({ x, y, way })
  /** Around the middle of a round corner, `from` so many quarters on. */
  const corner = (x: number, y: number, r: number, from: number) => {
    for (let i = 0; i <= 8; i++) {
      const a = (from + i / 8) * (Math.PI / 2)
      const [c, s] = [Math.cos(a), Math.sin(a)]
      straight(x + s * r, y - c * r, [s, -c])
    }
  }
  straight(0, LOW, [0, -1])
  corner(WIDE - UNDER, LOW + UNDER, UNDER, 0)
  corner(WIDE - OVER, HIGH - OVER, OVER, 1)
  corner(OVER - WIDE, HIGH - OVER, OVER, 2)
  corner(UNDER - WIDE, LOW + UNDER, UNDER, 3)
  straight(0, LOW, [0, -1])
  let far = 0
  return spots.map((spot, i) => {
    const { x, y } = spots[Math.max(0, i - 1)]
    far += Math.hypot(spot.x - x, spot.y - y)
    return { ...spot, far }
  })
}

/** From the opening over the round edge to the back: how far inwards that is, how far to
 * the front, how far it is turned from the side (0) to the front (1) and on to the inner
 * side (2), and how much light gets there. */
type Row = [inwards: number, z: number, turned: number, open: number]
const rows: Row[] = [
  [THICK, FRONT - 4, 2, 0.4],
  [THICK, DEEP - 2.4, 2, 0.8],
  [THICK - 0.4, DEEP - 0.8, 1.6, 1.3],
  ...[0, 0.2, 0.4, 0.6, 0.8, 1].map((t): Row => {
    const a = t * (Math.PI / 2)
    const [aside, ahead] = [Math.sin(a), Math.cos(a)]
    return [SOFT * (1 - aside), DEEP - SOFT * (1 - ahead), 1 - t, 2.1]
  }),
  [0, DEEP - 20, 0, 1.9],
  [0, 4 - DEEP, 0, 1.6],
  [4, -DEEP, -1, 0.5],
]

/** The case without its front, with the grain of the veneer going around it. */
export function shell(mesh: Mesh) {
  const edges = around()
  const all = edges.at(-1)!.far
  return mesh.grid(edges.length - 1, rows.length - 1, (u, v) => {
    const { x, y, way, far } = edges[Math.round(u * (edges.length - 1))]
    const [inwards, z, turned, open] = rows[Math.round(v * (rows.length - 1))]
    const a = turned * (Math.PI / 2)
    const [side, front] = [Math.cos(a), Math.sin(a)]
    // Hardly any light comes from the shelf below.
    const low = 0.45 + 0.55 * Math.min(1, (y - LOW) / 34)
    return [
      [x - way[0] * inwards, y - way[1] * inwards, z],
      [way[0] * side, way[1] * side, front],
      far / all,
      (inwards - z) / GRAIN + 0.547,
      open * low * (1 + 0.6 * Math.min(0, way[1])),
    ]
  })
}
