import type { Tone } from '../../../bricks/palette'
import type { Mesh, Point } from '../../../geometry'
import { add } from '../../shapes'

/** An edge of something round: how far out it is, how high, and which way it faces, up from
 * level. */
type Edge = { at: [radius: number, y: number]; faces: number; tone?: Tone }
/** Where on it the paint is gone: how far round, for how long and how wide. */
type Rub = [turn: number, long: number, wide: number]

/** Lets the wood show where the paint has rubbed off an edge. */
export function worn(
  mesh: Mesh,
  { at: [radius, y], faces, tone = 'bark3' }: Edge,
  rubs: Rub[],
) {
  const [out, up] = [Math.cos(faces), Math.sin(faces)]
  const rub = (m: Mesh, [middle, long, wide]: Rub) =>
    m.grid(1, 7, (u, v) => {
      const s = v * 2 - 1
      const turn = middle + (long * s) / radius
      // Thin at both ends, and never quite straight.
      const ragged = 0.75 + 0.25 * Math.sin(9 * v + long)
      const off =
        (2 * u - 1) * wide * Math.sqrt(1 - s * s) * ragged +
        0.18 * Math.sin(5 * s + long)
      const r = radius + 0.1 * out - up * off
      const n: Point = [Math.sin(turn) * out, up, Math.cos(turn) * out]
      const high = y + 0.1 * up + out * off
      return [[Math.sin(turn) * r, high, Math.cos(turn) * r], n, 0, 0]
    })
  const all = (m: Mesh) => rubs.forEach((one) => rub(m, one))
  add(mesh, all, { tone })
}
