import type { Room } from './bookcase'
import { AHEAD } from './bookcase/crown'
import type { Point } from './geometry'

/**
 * How many times as high as the board the bookcase is, however much is written on that.
 * With one and a half it looked too big, and with two thirds too small. Nearly level would
 * look like a mistake, so there is a clear step between the two.
 */
export const HIGHER = 1.2
/** It is no larger than in front of the books, or one would have to step up to it from
 * behind the screen, nor so small that the reader sees it from too far away. */
const LEAST = 0.28
const MOST = 1

/**
 * How large the bookcase is in the room beside a board that is so high. A unit is a pixel
 * of the page both in front of the books and in front of the board, so on one wall one of
 * them would be far too big. All of the bookcase is this much smaller there, towards the
 * middle of the books, and whoever stands in front of those is as much closer to them.
 * What is so much smaller from so much closer looks the same, so nothing on the shelves
 * goes by this.
 */
export const sizeBeside = ({ crown, foot }: Room, board: number) =>
  Math.max(LEAST, Math.min(MOST, (HIGHER * board) / (crown - foot)))

/** What sticks out to the front of it, over its feet and under its top. */
const FRONT = 40

/** The bookcase as it hangs in the room, in the units of that. */
export const hungIn = (
  { k, end, wide, crown, foot, rear }: Room,
  size: number,
) => ({
  ...{ k, size, end: end * size, wide: wide * size },
  ...{ crown: crown * size, foot: foot * size, rear: rear * size },
  ...{ front: FRONT * k * size, ahead: AHEAD * k * size },
})
export type Hung = ReturnType<typeof hungIn>

/** How the room is moved for a reader who has the bookcase moved like that, in the units
 * of each, and the other way round. */
export const roomMoved = (
  [x, y, z]: Point,
  eye: number,
  size: number,
): Point => [x * size, y * size, eye * (1 - size) + z * size]
export const shelfMoved = (
  [x, y, z]: Point,
  eye: number,
  size: number,
): Point => [x / size, y / size, (z - eye * (1 - size)) / size]
