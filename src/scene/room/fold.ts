import { seenAt, waysOf, type Screen } from '../eyes'
import { place, type Matrix, type Point } from '../geometry'
import type { Plan } from './plan'

/**
 * The room is reckoned with as if it were flat: the wall with the bookcase, and right after
 * it the one with the board. That one is folded towards the reader where the two meet, by
 * a quarter turn. So each of them is made, and lit, like one that the reader stands in front
 * of, and only has a place of its own.
 */
export type Side = 'books' | 'board'
export const SIDES: Side[] = ['books', 'board']

/** Where the two walls meet: how far across, and how far back. */
export type Corner = Pick<Plan, 'corner' | 'wall'>

/** The line where they meet goes so many pixels to either side at the most. */
const BESIDE = 4

/** A spot of the flat room where it really is, if it is on that wall or before it. */
export const folded = (
  { corner, wall }: Corner,
  side: Side,
  [x, y, z]: Point,
): Point =>
  side === 'books' ? [x, y, z] : [corner + wall - z, y, wall + x - corner]

/** And the other way round: where a spot of the room would be for one of the walls, if that
 * were as flat. */
export const flat = (
  { corner, wall }: Corner,
  side: Side,
  [x, y, z]: Point,
): Point =>
  side === 'books' ? [x, y, z] : [corner + z - wall, y, wall + corner - x]

/** The walls that are in the picture. Each of them ends where the other one begins, and that
 * is always before the reader. */
export function wallsSeen(
  { corner, wall }: Corner,
  screen: Screen,
  [across, , back]: Point,
): Side[] {
  const { left } = seenAt(screen, [corner + across, 0, wall + back])
  if (left < -BESIDE) return ['board']
  return left > screen.width + BESIDE ? ['books'] : SIDES
}

/** How one of the walls is moved and turned in the picture, and where the reader is then and
 * which way they look, all in its own flat measure. */
export type Faced = { model: Matrix; viewer: Point; ahead: Readonly<Point> }

function facedAnew(
  corner: Corner,
  side: Side,
  screen: Screen,
  shift: Point,
): Faced {
  const [x, y, z] = shift
  const viewer = flat(corner, side, [-x, -y, screen.eye - z])
  const { ahead } = waysOf(screen)
  if (side === 'books') return { model: place(shift), viewer, ahead }
  const from = folded(corner, side, [0, 0, 0])
  const [left, up, out] = from.map((n, i) => n + shift[i])
  return {
    model: new Float32Array([
      ...[0, 0, 1, 0],
      ...[0, 1, 0, 0],
      ...[-1, 0, 0, 0],
      ...[left, up, out, 1],
    ]),
    viewer,
    ahead: [ahead[2], 0, -ahead[0]],
  }
}

type Asked = Parameters<typeof facedAnew>
/** What was asked about each of them last, and the answer. */
const last = new Map<Side, { asked: Asked; is: Faced }>()

/** Everything on a wall asks for this in each picture of the room, so it is worked out once
 * for all of them. */
export function facing(...asked: Asked): Faced {
  const [, side] = asked
  const had = last.get(side)
  if (had && asked.every((one, i) => one === had.asked[i])) return had.is
  const is = facedAnew(...asked)
  last.set(side, { asked, is })
  return is
}
