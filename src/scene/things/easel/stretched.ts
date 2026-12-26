import type { Mesh, Point } from '../../geometry'
import { add } from '../shapes'
import { onPainting, onSide } from './art'
import { LEDGE, leaning } from './frame'

/** Half as wide as the canvas is, how high, how deep, and how far in front of the easel's
 * legs its back is. */
const WIDE = 85
const HIGH = 128
const DEEP = 14
const BACK = 2
/** How far its edge is rounded, as cloth is that goes over wood. */
const SOFT = 1.8

export const TOP = LEDGE + HIGH
export const FACE = BACK + DEEP

/** From its face over the edge to its back: how far inwards, how far to the front, and how
 * far it is turned from the face (0) to the side (1). */
const over: [inwards: number, z: number, turned: number][] = [
  [SOFT, FACE, 0],
  [SOFT * 0.3, FACE - SOFT * 0.3, 0.5],
  [0, FACE - SOFT, 1],
  [0, BACK, 1],
]

/** The painting on its canvas, which goes around the edges. */
export function stretched(mesh: Mesh) {
  add(
    mesh,
    (m) => {
      const [x0, y0] = [SOFT - WIDE, LEDGE + SOFT]
      const [wide, high] = [2 * (WIDE - SOFT), HIGH - 2 * SOFT]
      m.grid(1, 12, (u, v) => {
        const up = high * v * v
        const at: Point = [x0 + wide * u, y0 + up, FACE]
        return [
          at,
          [0, 0, 1],
          ...onPainting(
            inside(u, wide, WIDE),
            1 - inside(v * v, high, HIGH / 2),
          ),
          // The ledge keeps some light from what is right above it.
          1 - 0.45 * Math.exp(-up / 7),
        ]
      })
      for (const way of [-1, 1]) {
        side(m, way)
        end(m, way)
      }
    },
    { to: leaning },
  )
}
/** Where on the whole that is, for one that is a little further in. */
const inside = (t: number, part: number, half: number) =>
  0.5 + ((t - 0.5) * part) / (2 * half)

/** The left (-1) or right (1) side, with its upper end where that of the drawing is. */
function side(mesh: Mesh, way: number) {
  mesh.grid(1, over.length - 1, (u, v) => {
    const [inwards, z, a] = fold(v)
    const y = LEDGE + inwards + (HIGH - 2 * inwards) * u
    return [
      [way * (WIDE - inwards), y, z],
      [way * Math.sin(a), 0, Math.cos(a)],
      ...onSide(1 - u, (FACE - z) / DEEP),
      // The shade there is darker than it would be, so close to the lamp.
      1 + 0.9 * Math.sin(a),
    ]
  })
}
/** The upper (1) or lower (-1) one, of which one sees next to nothing. */
function end(mesh: Mesh, way: number) {
  const middle = LEDGE + HIGH / 2
  mesh.grid(1, over.length - 1, (u, v) => {
    const [inwards, z, a] = fold(v)
    return [
      [(WIDE - inwards) * (2 * u - 1), middle + way * (HIGH / 2 - inwards), z],
      [0, way * Math.sin(a), Math.cos(a)],
      ...onSide(way > 0 ? 0.1 : 0.95, (FACE - z) / DEEP),
    ]
  })
}
const fold = (v: number) => {
  const [inwards, z, turned] = over[Math.round(v * (over.length - 1))]
  return [inwards, z, (turned * Math.PI) / 2]
}
