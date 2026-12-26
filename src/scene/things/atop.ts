import { ivy } from './atop/ivy'
import { luggage } from './atop/luggage'
import type { Place, Room, Thing } from './thing'

/** Nothing else needs to know where the crown of the bookcase ends. */
type Whole = Room & { crown?: number }

/** How far the lid that they stand on is below that. */
const LID = 12

/** So far from the left (-1) or the right end of the bookcase, and from its front. */
const atopOf =
  (way: -1 | 1, [x, z]: [x: number, z: number], turn?: number) =>
  ({ k, end, crown }: Whole): Place[] =>
    crown === undefined
      ? []
      : [{ at: [way * (end - x * k), crown - LID * k, z * k], turn }]

/**
 * What is kept on top of the bookcase, all year round. It comes into sight on the way to
 * the board, once the reader has stepped back. From down there the crown hides what is
 * low or far back, and on a wide screen there is little wall over it, so all of this is
 * low, and what one sees of it is no higher than half of that.
 */
export const atop: Record<string, Thing> = {
  ivy: {
    ...{ make: ivy, places: atopOf(-1, [92, -44]), size: 1 },
    room: [196, 132, 110],
  },
  luggage: {
    ...{ make: luggage, places: atopOf(1, [300, -120], -7), size: 1 },
    room: [175, 121, 0],
  },
}
