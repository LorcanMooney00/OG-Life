import type { Mesh, Point } from '../../../geometry'
import { around, needle, spots } from '../fir'
import { DEEP, dot, HIGH, ROUND, TALL, WIDE } from './round'

/** The candles in the fir: where each begins, half as thick as they are, and their flames. */
export type Candles = { feet: Point[]; thick: number; flames: Point[] }

/** From deep inside to the tips. */
const tones = spots([
  ...(['fir0', 'fir0', 'fir1', 'fir1'] as const),
  ...(['fir2', 'fir2', 'fir3', 'fir4'] as const),
])
export const DARK = tones[0]
/** High on the left and in front, where the lamp is. */
const LAMP = [-0.42, 0.62, 0.66]
/** How high the needles lie on the plate. */
const FLOOR = 8.4

/** Whether a needle that begins there would grow out of the wax. */
const inWax = ([x, y, z]: Point, { feet, thick }: Candles) =>
  feet.some(
    (at) => y > at[1] && (x - at[0]) ** 2 + (z - at[2]) ** 2 < thick ** 2,
  )

/** How much light of the flames gets to a spot that faces that way. `firelit` would take too
 * long for thousands of needles. */
function warmth(at: Point, faces: number[], flames: Point[]) {
  let sum = 0
  for (const flame of flames) {
    const x = flame[0] - at[0]
    const y = flame[1] - at[1]
    const z = flame[2] - at[2]
    const far = Math.sqrt(x * x + y * y + z * z)
    const turned = (x * faces[0] + y * faces[1] + z * faces[2]) / far
    sum += Math.max(0, turned + 0.3) / (1 + (far / 40) ** 2)
  }
  return sum
}

/** Needles along a sprig, darker the deeper they are in the ring, and paler on the side of
 * the lamp. */
export function dress(
  mesh: Mesh,
  line: Point[],
  candles: Candles,
  seed: number,
) {
  around(line, { long: 11.5, count: 37, seed }, (root, tip, out, luck) => {
    if (inWax(root, candles)) return
    const wide = Math.hypot(tip[0], tip[2] / DEEP) || 1
    const [away, up] = [(wide - ROUND) / WIDE, (tip[1] - HIGH) / TALL]
    const far = Math.hypot(away, up) || 1
    // Which way the ring faces there, as if it were smooth.
    const faces = [
      ((tip[0] / wide) * away) / far,
      up / far,
      ((tip[2] / DEEP / wide) * away) / far,
    ]
    const lit = dot(faces, LAMP)
    const outer = Math.min(1, Math.max(0, far - 0.7) / 0.9)
    const pale = outer * 0.55 + luck * 0.36 + lit * 0.3 - 0.12
    const tone = Math.max(0, Math.min(0.999, pale)) * tones.length
    tip[1] = Math.max(tip[1], FLOOR)
    const warm = 1.3 * warmth(tip, faces, candles.flames)
    needle(mesh, {
      ...{ root, tip, wide: 0.75, bulge: 0.3 },
      tone: tones[Math.floor(tone)],
      open: [0.2 + 0.3 * warm, 0.3 + 0.7 * outer * (0.65 + 0.35 * lit) + warm],
      facing: [
        faces[0] + out[0] * 0.2,
        faces[1] + out[1] * 0.2 - 0.2,
        // Never away from the reader, or it would only reflect the pale room.
        Math.max(0.8, faces[2] + out[2] * 0.2 + 0.7),
      ],
    })
  })
}
