import type { Room } from '../bookcase'
import { BORDER, WIDE } from '../bricks/frame'
import type { Pair } from '../room/outline'
import { POST, UPRIGHT } from './joinery'

export type Shelves = Pick<Room, 'body' | 'frames' | 'k'>
/** Edges that go straight up, to the left and to the right of something: how far across
 * they are, and how far forward. */
export type Edges = [left: Pair, right: Pair]

/**
 * The edges next to a spot on the shelf below the books, which is so far across. They are
 * those of the uprights, or of the week's picture where that is nearer, and stand further
 * forward than what is there. So whoever sees the bookcase from the side may have one of them
 * before that.
 */
export function beside({ body, frames, k }: Shelves, x: number): Edges {
  const { at, unit } = frames.week
  const wide = (WIDE[0] / 2 + BORDER) * unit
  const last = body.end - POST / 2
  const all = [...body.posts, -last, last].map((middle) =>
    [middle - POST / 2, middle + POST / 2, UPRIGHT].map((n) => n * k),
  )
  all.push([-wide, wide, at[2]])
  const [left] = all
    .filter(([, to]) => to < x)
    .sort(([, a], [, b]) => b - a)
    .map(([, to, front]): Pair => [to, front])
  const [right] = all
    .filter(([from]) => from > x)
    .sort(([a], [b]) => a - b)
    .map(([from, , front]): Pair => [from, front])
  return [left, right]
}
