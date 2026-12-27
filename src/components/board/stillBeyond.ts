import { BOARD } from '../../scene/room/boards'
import { between } from './rest'

/** After so many boards of the floor the same come again. */
export const BOARDS = 8
/** The rail on the wall is so many pixels under the board, and the floor so far under that
 * for each `k`. So far beside the board stands an upright of the panelling, and under that
 * two boards of the floor meet. */
const RAIL = 132
const PANELS = 560
const UPRIGHT = 120
/** Whoever has the board high up would be under the floor. They look down on it by this
 * part of the screen at least. */
const DOWN = 0.1
/** The light around the board is a picture that goes so far to each side. It has faded into
 * that on the whole wall when the board is so much smaller than usual. */
const AROUND = 240
const FADED = 0.1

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
  const around = Math.max(left, top, width - right, height - foot)
  return {
    /** Whether they do. A smaller one always counts, as it fades then. */
    isBeyond: zoom < 1 || around > AROUND * is,
    at: {
      ...{ 'rail-at': rail + 'px', 'floor-at': floor + 'px' },
      'floor-lies': `matrix(${board}, 0, ${aside}, ${floor - eyes}, ${width / 2}, ${eyes})`,
      faded: between((1 - zoom) / FADED, 0, 1) + '',
    },
  }
}
