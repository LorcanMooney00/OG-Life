import {
  DEEPER,
  partOf,
  seesBoth,
  widerThan,
  type Overall,
} from '../../scene/overall'
import { between, both, type Point, type Range, type Span } from './rest'

export { DEEPER, partOf, seesBoth, type Overall }

/** From where they see both walls they can look so much further to either side, up and down, as
 * parts of the screen. */
const BESIDE = [0.3, 0.12]

/** To the right that is as far as the board goes on over the edge of the screen. */
const mostOf = (sight: Point, axis: 0 | 1): Span => {
  const most = BESIDE[axis] * sight[axis]
  if (axis) return [-most, most]
  return [-most, Math.max(most, (widerThan(...sight) - 1) * sight[0])]
}

/** How far beside the middle that is, `at` which it is by now. */
export const lookFrom = (at: Point, centre: Point, sight: Point): Point =>
  both((i) => {
    return between(at[i] - centre[i], ...mostOf(sight, i))
  })

/** The more they see of the room, the sooner what they can look over ends around the middle. */
export function narrowed(
  range: Range,
  part: number,
  centre: number,
  sight: Point,
  axis: 0 | 1,
): Range {
  if (!part) return range
  const [least, most] = mostOf(sight, axis)
  const to = ([from, until]: Span): Span => [
    from + (centre + least - from) * part,
    until + (centre + most - until) * part,
  ]
  const { written, board, wall } = range
  return { written: to(written), board: to(board), wall: to(wall) }
}
