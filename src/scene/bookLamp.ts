import type { Room } from './bookcase'
import { mix } from './easing'
import type { Gaze } from './gaze'
import type { Point } from './geometry'
import { EVENING, type Evening } from './light/lamp'
import type { Renderer } from './renderer'
import type { Light } from './stage'
import { CLOSER, lookingDown, viewFrom } from './view'
import { along } from './walk'

/**
 * The pool of lamplight on the books: how far across and up from the middle of
 * the shelf it is, and how wide. It comes up from a small one, low down, as the
 * shelf arrives. Sizes are for a 390-wide shelf.
 */
const POOL: Point = [-15, 195, 480]
const POOL_FIRST: Point = [-45, 130, 210]
/** The same on the shelf below, from there up, and how much less tall it is. */
const POOL_BELOW = 130
const SQUAT_BELOW = 0.5
/** The pool is flat, so the boards above and below the books stay dark. The lamp
 * is large, so that a book grows only a little brighter close to it, and hangs
 * lower than over the desk, so it gets in behind the books. */
export const SHELF: Evening = {
  ...EVENING,
  lean: [0.09, -0.29, 0.15],
  large: 1,
  squat: 1,
}
/** How much further across it reaches for all that a wide screen shows more. */
const REACH = 0.2
/** How much wider it gets for a reader who is twice as far away, on the way to the
 * board. From there one sees the bookcase as a whole, in the light of the room. */
const WIDER = 1
/** How bright it is, at first and in the end. */
const LIGHT_FIRST = 0.4
const SHELF_LIGHT = 1.38

/** What it goes by: where the reader looks, and how far they have turned to the board. */
type Seen = { room: Room; renderer: Renderer; gaze: Gaze; turned: number }

/** Where in the bookcase the lamp is, which goes back to the books with a reader
 * who turns to the board. */
function looking({ room, gaze, turned }: Seen) {
  const { at, off } = gaze
  const left = 1 - along(turned)
  const { look, ...rest } = lookingDown(room.rows, at[1] * left)
  return { ...rest, look: look - off[1] * left }
}

/** The lamp over the books, which comes up as the shelf arrives. */
export function bookLamp(seen: Seen, entrance: number, [, , z]: Point): Light {
  const { room, renderer, gaze } = seen
  const { k } = room
  const { look, shelf, below } = looking(seen)
  // A little behind the shelf itself, as a lamp takes a moment to warm.
  const up = entrance * entrance
  const [x, y, wide] = POOL.map((n, i) => mix(POOL_FIRST[i], n, up) * k)
  const across = renderer.width / (POOL[2] * k)
  const reach = 1 + REACH * Math.max(0, across - 1)
  const further = viewFrom(room, gaze.at)[2] - z
  const wider = 1 + (WIDER * Math.max(0, further)) / renderer.eye
  return {
    depth: -CLOSER * k * (1 - entrance) - z,
    // It goes along to wherever the reader looks.
    pool: [
      x,
      shelf + mix(y, POOL_BELOW * k, below) + look,
      wide * reach * wider,
    ],
    evening: {
      ...SHELF,
      squat: mix(SHELF.squat, SQUAT_BELOW, below) * reach,
      outside: SHELF.outside * reach * reach,
    },
    settle: 0,
    dim: mix(LIGHT_FIRST, SHELF_LIGHT, up),
  }
}
