import type { Room } from './bookcase'
import { AHEAD } from './bookcase/crown'
import type { Point } from './geometry'

/**
 * How large the bookcase is in the room. A unit is a pixel of the page both in front of the
 * books and in front of the board. On one wall that made books of half a metre beside a
 * board of 90 cm, in a bookcase of up to 3 m. So there all of it is this much smaller,
 * towards the middle of the books, and whoever stands in front of those is as much closer
 * to them: the books are 20 to 27 cm high then, and the crown is under any ceiling, at 2.4 m.
 * What is so much smaller from so much closer looks the same, so nothing on the shelves
 * goes by this.
 */
export const SIZE = 0.45

/** How high over the floor it hangs. Its lower edge is level with that of the board. */
const HIGH = 700
/** What sticks out to the front of it, over its feet and under its top. */
const FRONT = 40

/** The bookcase as it hangs in the room, in the units of that, and the floor under it. */
export const hungIn = ({ k, end, wide, crown, foot, rear }: Room) => ({
  ...{ k, end: end * SIZE, wide: wide * SIZE },
  ...{ crown: crown * SIZE, foot: foot * SIZE, rear: rear * SIZE },
  ...{ front: FRONT * k * SIZE, ahead: AHEAD * k * SIZE },
  floor: foot * SIZE - HIGH * k,
})
export type Hung = ReturnType<typeof hungIn>

/** How the room is moved for a reader who has the bookcase moved like that, in the units
 * of each, and the other way round. */
export const roomMoved = ([x, y, z]: Point, eye: number): Point => [
  ...([x * SIZE, y * SIZE] as const),
  eye * (1 - SIZE) + z * SIZE,
]
export const shelfMoved = ([x, y, z]: Point, eye: number): Point => [
  ...([x / SIZE, y / SIZE] as const),
  (z - eye * (1 - SIZE)) / SIZE,
]
