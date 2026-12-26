import type { Room } from './bookcase'
import { clamp, mix, smooth } from './easing'
import type { Way } from './gaze'
import type { Point } from './geometry'

/** What it takes to know how the bookcase is seen. */
export type Shelves = Pick<Room, 'across' | 'back'> & {
  rows: Pick<Room['rows'][number], 'look' | 'y'>[]
}

/** How far the reader looks down, and how high the shelf there is. */
export function lookingDown(rows: Shelves['rows'], at: number) {
  const down = clamp(at / (rows.length - 1)) * (rows.length - 1)
  const i = Math.min(rows.length - 2, Math.floor(down))
  // Past either end there is no more shelf, but it still gives a little.
  const on = at - i
  return {
    look: mix(rows[i].look, rows[i + 1].look, on),
    shelf: mix(rows[i].y, rows[i + 1].y, on),
    below: Math.min(1, down),
  }
}

/** How the bookcase is moved for whoever looks there: across, up, and back. */
export function viewFrom(
  { across, back, rows }: Shelves,
  [aside, down]: Way,
): Point {
  const { look, below } = lookingDown(rows, down)
  const away = smooth(1 - (1 - Math.min(1, Math.abs(aside))) * (1 - below))
  return [-across * aside, look, -back * away]
}
