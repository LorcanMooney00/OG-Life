import { BOARD } from '../../scene/room/boards'
import { between } from '../../lib/hands/rest'

/** After so many boards of the floor the same come again. */
export const BOARDS = 8
/** The rail on the wall is so many pixels under the board, and the floor so far under that
 * for each `k`. So far beside the board stands an upright of the panelling, and under that
 * two boards of the floor meet. */
const RAIL = 132
const PANELS = 560
const UPRIGHT = 288
/** Whoever has the board high up would be under the floor. As in the room their eyes stay
 * over it, by this part of the screen at least, and they look down from there. */
const DOWN = 0.32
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
 * what is right around the board. */
export function beyond(
  { left, top, right, foot, is, k }: Wall,
  zoom: number,
  [width, height]: [number, number],
) {
  const rail = foot + RAIL * is
  const floor = rail + PANELS * k * is
  // All the edges of its boards come from one spot, as high as the eyes of the reader.
  const eyes = Math.min(height / 2, floor - DOWN * height)
  const board = BOARD * k * is
  const edge = (left - UPRIGHT * k * is - width / 2) / board
  const aside = (edge % BOARDS) * board
  const ends = Math.max(left, top, width - right, height - foot) - AROUND * is
  return {
    ...{ 'rail-at': rail + 'px', 'floor-at': floor + 'px' },
    'floor-lies': `matrix(${board}, 0, ${aside}, ${floor - eyes}, ${width / 2}, ${eyes})`,
    /** How much of all that is there. Mostly nobody sees that far. */
    faded: between(Math.max((1 - zoom) / SMALLER, ends / SEEN), 0, 1) + '',
  }
}
