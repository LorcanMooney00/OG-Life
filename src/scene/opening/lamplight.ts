import { mix } from '../easing'
import type { Light } from '../renderer'
import { SHELF_LIGHT } from '../shelf'
import type { Shot } from './shot'
import type { Progress } from './timeline'

/** From the pool of light on the shelf to the even light of the page. */
export function lamplight(
  { shelf, times, vw, vh }: Shot,
  { behind, swing, zoom }: Progress,
  depth: number,
): Light {
  const [px, py, radius] = shelf.pool()
  return {
    depth,
    pool: [
      mix(px, 0, swing),
      mix(py, vh * 0.04, swing),
      mix(radius, Math.max(vw, vh) * 0.52, swing),
    ],
    settle: zoom,
    dim: times.fromShelf ? mix(mix(SHELF_LIGHT, 0.4, behind), 1, swing) : 1,
  }
}
