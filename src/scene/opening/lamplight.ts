import { mix } from '../easing'
import type { Point } from '../geometry'
import { EVENING, type Evening } from '../light/lamp'
import type { Light } from '../renderer'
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
  ...EVENING,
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
  const from = shelf.light(1 - behind)
  const [x, y, wide] = from.pool
  const row = from.evening
  const blend = (from: number, to: number) => mix(from, to, swing)
  // The desk's light is as strong as the page's well before it is as pale.
  const calm = 1 - (1 - zoom) ** 3
  return {
    // The shelf is right in front of the reader, and the desk further back.
    depth: blend(from.depth, depth),
    pool: [
      blend(x, vw * POOL[0]),
      blend(y, vh * POOL[1]),
      blend(wide, Math.max(vw, vh) * POOL[2]),
    ],
    evening: {
      lean: row.lean.map((n, i) => blend(n, DESK.lean[i])) as Point,
      away:
        1 / (blend(1 / row.away, 1 / DESK.away) - FLIGHT * swing * (1 - swing)),
      large: blend(row.large, DESK.large),
      squat: blend(row.squat, DESK.squat),
      outside: blend(row.outside, DESK.outside),
      room: blend(row.room, DESK.room),
      dusk: blend(row.dusk, DESK.dusk),
      pale: blend(row.pale, DESK.pale),
      cool: blend(row.cool, DESK.cool),
    },
    settle: zoom,
    dim: mix(blend(from.dim, DESK_LIGHT), 1, calm),
    // That of the room, around a small shelf.
    apart: from.apart && {
      ...from.apart,
      part: from.apart.part * (1 - swing),
    },
  }
}
