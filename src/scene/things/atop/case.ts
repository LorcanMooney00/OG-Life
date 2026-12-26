import type { Mesh, Point } from '../../geometry'

/** Half as wide as the case is, its height, and half as deep. */
const WIDE = 160
export const HIGH = 72
export const DEEP = 95
/** Where it opens. */
const SPLIT = 45
/** How far its corners are rounded, as seen from above, and how long that is. */
const ROUND = 20
const BEND = (ROUND * Math.PI) / 2
/** The flat part of its front, from the middle to where a corner begins. */
const FLAT = WIDE - ROUND

/** A spot on the case, `s` along from the middle of its front, `y` high and `out` from
 * its side: where that is, and the way it faces. */
function around(s: number, y: number, out = 0): [at: Point, way: Point] {
  const [way, far] = [Math.sign(s), Math.abs(s) - FLAT]
  const turn = Math.max(0, Math.min(1, far / BEND)) * (Math.PI / 2)
  const [sin, cos] = [Math.sin(turn), Math.cos(turn)]
  const x = Math.min(FLAT, Math.abs(s)) + (ROUND + out) * sin
  const z = DEEP - ROUND + (ROUND + out) * cos - Math.max(0, far - BEND)
  return [
    [way * x, y, z],
    [way * sin, 0, cos],
  ]
}

/** How far along each column of its mesh is, over the front and both sides. The back is
 * never seen. */
const columns = [0.35, 0.7, 1]
  .map((t) => t * FLAT)
  .concat([0.25, 0.5, 0.75, 1].map((t) => FLAT + t * BEND))
  .concat(FLAT + BEND + 2 * DEEP - ROUND)
const steps = [...columns.map((s) => -s).reverse(), 0, ...columns]

/** Its outline from below, as how high, how far in, how far it faces up, and how much
 * light gets there. The leather is worn pale along the edges. */
const outline: [y: number, inwards: number, up: number, open: number][] = [
  [0, 0, 0, 0.5],
  [22, -0.6, 0, 0.95],
  [SPLIT - 4, 0, 0, 1.05],
  [SPLIT - 1, 1.6, 0.6, 1.2],
  [SPLIT - 0.4, 5, 1, 0.1],
  [SPLIT + 0.4, 5, -1, 0.1],
  [SPLIT + 1, 1.2, -0.6, 0.6],
  [SPLIT + 4, 0, 0, 1],
  [HIGH - 8, 0, 0.1, 1.05],
  [HIGH - 2.8, 2, 0.6, 1.3],
  [HIGH, 8, 1, 1.1],
]

/** A case of old leather, with a lid that is not as high as the rest. */
export function body(mesh: Mesh) {
  mesh.grid(steps.length - 1, outline.length - 1, (u, v) => {
    const s = steps[Math.round(u * (steps.length - 1))]
    const [y, inwards, up, open] = outline[Math.round(v * (outline.length - 1))]
    const [at, way] = around(s, y, -inwards)
    const flat = Math.sqrt(1 - up * up)
    // Not quite even, after all these years.
    const worn = 0.05 * Math.sin(s * 0.06 + y * 0.11) + 0.04 * Math.sin(y * 0.2)
    const facing: Point = [way[0] * flat + worn, up, way[2] * flat]
    // Its sides are turned away from the light.
    return [at, facing, s / 90, y / 90, open * (0.4 + 0.6 * way[2])]
  })
  // Its top, from that edge to the back.
  return mesh.grid(steps.length - 1, 1, (u, v) => {
    const s = steps[Math.round(u * (steps.length - 1))]
    const [[x, y, z]] = around(s, HIGH, -8)
    return [[x, y, v ? -DEEP : z], [0, 1, 0], x / 90, z / 90]
  })
}

/** How far along the case the middle of such a corner is, and how far it goes from
 * there. Its last row turns in to the case. */
const MIDDLE = 156
const rows = [0, 13, 24, 24.6]

/** Thicker leather over a corner of the lid, on the left (-1) or the right (1). */
export function corner(mesh: Mesh, way: -1 | 1) {
  mesh.grid(8, 3, (u, v) => {
    const row = Math.round(v * 3)
    const turn = Math.PI * (1 + u)
    const [at, face] = around(
      way * (MIDDLE + rows[row] * Math.cos(turn)),
      HIGH - 4 + rows[row] * Math.sin(turn),
      row < 3 ? 1.2 : 0,
    )
    return [at, face, 0, 0, row < 3 ? 1 : 0.5]
  })
}
