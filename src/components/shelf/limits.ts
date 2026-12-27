import type { Hangs } from '../../lib/hands/moving'
import {
  between,
  both,
  type Point,
  type Range,
  type Span,
} from '../../lib/hands/rest'

/** From this size on there is no more to see than from the usual places, and one looks from
 * end to end of that. The smaller the shelf is, the more there is of the room around it. */
const USUAL = 0.82
/** This small it can be anywhere on the screen, as long as so much of that still has the
 * bookcase in it. */
const FAR = 0.5
const LEFT = 0.3
/** How much of the screen all of the bookcase takes up at its smallest: of the width, and of
 * the height. It is smaller than that for the board to be in sight beside it, but no smaller
 * than half as high as the screen. */
const [WIDE, HIGH] = [0.8, 0.7]
const LEAST = 0.5

/** Where the shelves are from the middle of the books, across or down: from where to where
 * one sees them from the usual places, and all of the bookcase. */
export type Edges = Hangs & { usual: Span; whole: Span }

const mix = (a: number, b: number, part: number) => a + (b - a) * part

/** How far the shelves can be moved when they are that large. */
export function rangeOf({ sight, usual, whole }: Edges, size: number): Range {
  /** For all of that to pass by, or for all of it to be on the screen. */
  const past = ([from, to]: Span) =>
    [size * from + sight / 2, size * to - sight / 2].sort((a, b) => a - b)
  const [near, all] = [past(usual), past(whole)]
  const part = between((USUAL - size) / (USUAL - FAR), 0, 1)
  const board = both((i) => mix(near[i], all[i], part))
  const beyond = both(
    (i) => size * whole[i] + (i ? 1 : -1) * (0.5 - LEFT) * sight,
  )
  return {
    written: board,
    board,
    wall: [
      Math.min(board[0], mix(near[0], beyond[0], part)),
      Math.max(board[1], mix(near[1], beyond[1], part)),
    ],
  }
}

/** Where they are with the middle of the bookcase in the middle of the screen. */
export const centreOf = (ways: [Edges, Edges], size: number): Point =>
  both((i) => (size * (ways[i].whole[0] + ways[i].whole[1])) / 2)

/** How small they are for whoever looks straight at them, and has all of the bookcase in sight,
 * with some of the room around it. In a room they can go on from there, see `partOf`. From that small on they see the board `beside` it. A device that can't
 * draw the board draws no room either, and past the wood there would be nothing at all. So
 * there one sees no more than from the usual places. */
export function leastOf([across, down]: [Edges, Edges], beside?: number) {
  if (beside === undefined) return USUAL
  const [wide, high] = [across, down].map(
    ({ sight, whole: [from, to] }) => sight / (to - from),
  )
  const all = Math.min(WIDE * wide, HIGH * high)
  return beside < LEAST * high ? all : Math.min(all, beside)
}
