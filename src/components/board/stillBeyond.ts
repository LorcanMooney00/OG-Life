import { BLOCK, TIMES } from '../../scene/room/parquet'
import { between } from '../../lib/hands/rest'
import { RAIL, type Screen, type Spot } from './stillSeen'

/** After so many widths of a block the floor is the same again. */
export const ROUND = 2 * TIMES
/** The floor is so far under the rail on the wall, for each `k`. Its blocks are
 * laid from the corner of the room, which is so far beside the board. */
const PANELS = 560
export const CORNER = 330
/** The light around the board is a picture that goes so far to each side. It fades into that
 * on the whole wall for whoever sees one of its ends by so many pixels, and has done so when
 * the board is so much smaller than usual. */
const AROUND = 240
const SEEN = 60
const SMALLER = 0.1

/** How the board is seen on the wall: from where to where it goes, how large it looks, and
 * `k`. */
type Wall = Record<'left' | 'top' | 'right' | 'foot' | 'is' | 'k', number>

/** Where the rest of the room is in the pictures, for a reader who sees more of it than
 * what is right around the board, and has that spot of the screen straight ahead. */
export function beyond(
  { left, top, right, foot, is, k }: Wall,
  {
    ahead: [x, y],
    screen: [width, height],
    zoom,
  }: { ahead: Spot; screen: Screen; zoom: number },
) {
  const rail = foot + RAIL * is
  const floor = rail + PANELS * k * is
  // All of its edges that go to the wall come from that spot, which is as high as their eyes.
  const block = BLOCK * k * is
  const edge = (left - CORNER * k * is - x) / block
  const aside = (edge % ROUND) * block
  const ends = Math.max(left, top, width - right, height - foot) - AROUND * is
  return {
    ...{ 'rail-at': rail + 'px', 'floor-at': floor + 'px' },
    'floor-lies': `matrix(${block}, 0, ${aside}, ${floor - y}, ${x}, ${y})`,
    /** How much of all that is there. Mostly nobody sees that far. */
    faded: between(Math.max((1 - zoom) / SMALLER, ends / SEEN), 0, 1) + '',
  }
}
