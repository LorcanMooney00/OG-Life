import { mix } from '../easing'
import { EVENING, type Evening } from '../light/lamp'
import type { Light } from '../renderer'
import { SHELF_LIGHT } from '../shelf'
import type { Shot } from './shot'
import type { Progress } from './timeline'

/** Where the lamplight lands on the desk, as a part of the screen from the
 * middle, and how wide it is. */
const POOL = [-0.2, 0.18, 0.52]
/** Brighter there than the page will be. */
const DESK_LIGHT = 1.45
/** The lamp hangs closer than over the shelf, so its light falls off sooner.
 * The room is darker away from it and less warm, so that shadows have depth. */
const DESK: Evening = {
  away: 1.45,
  outside: 0.4,
  room: 0.21,
  dusk: 0.25,
  pale: 0.7,
}

/** How much further off it hangs on the way there. It would otherwise pass right
 * by the shelf, which is still in the picture, and leave the desk dark. */
const FLIGHT = 1.4

/** From the pool of light on the shelf to the even light of the page. */
export function lamplight(
  { shelf, vw, vh }: Shot,
  { behind, swing, zoom }: Progress,
  depth: number,
): Light {
  const [px, py, radius] = shelf.pool()
  const blend = (from: number, to: number) => mix(from, to, swing)
  // The desk's light is as strong as the page's well before it is as pale.
  const calm = 1 - (1 - zoom) ** 3
  return {
    // The shelf is right in front of the reader, and the desk further back.
    depth: depth * swing,
    pool: [
      blend(px, vw * POOL[0]),
      blend(py, vh * POOL[1]),
      blend(radius, Math.max(vw, vh) * POOL[2]),
    ],
    evening: {
      away:
        1 /
        (blend(1 / EVENING.away, 1 / DESK.away) - FLIGHT * swing * (1 - swing)),
      outside: blend(EVENING.outside, DESK.outside),
      room: blend(EVENING.room, DESK.room),
      dusk: blend(EVENING.dusk, DESK.dusk),
      pale: blend(EVENING.pale, DESK.pale),
    },
    settle: zoom,
    dim: mix(blend(mix(SHELF_LIGHT, 0.4, behind), DESK_LIGHT), 1, calm),
  }
}
