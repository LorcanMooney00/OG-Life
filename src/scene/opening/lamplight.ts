import { clamp, mix, smooth } from '../easing'
import type { Point } from '../geometry'
import type { Light } from '../renderer'
import type { Shot } from './shot'
import type { Progress } from './timeline'

/** From the pool of light on the shelf to the even light of the page. */
export function lamplight(
  { shelf, times, vw, vh }: Shot,
  { behind, swing, zoom }: Progress,
  depth: number,
): Light {
  const from = shelf.light(1 - behind)
  const [px, py, radius] = from.pool
  // The lamp is back in its usual place before the desk comes into sight.
  const low = 1 - smooth(clamp(swing * 2))
  return {
    // The shelf is right in front of the reader, and the desk further back.
    depth: depth * swing,
    pool: [
      mix(px, 0, swing),
      mix(py, vh * 0.04, swing),
      mix(radius, Math.max(vw, vh) * 0.52, swing),
    ],
    settle: zoom,
    dim: times.fromShelf ? mix(from.dim, 1, swing) : 1,
    squat: from.squat! * low,
    lean: from.lean!.map((n) => n * low) as Point,
  }
}
