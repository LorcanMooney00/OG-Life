import type { Edges } from './bookcase/beside'
import { rayOf, seenAt, waysOf, type Screen } from './eyes'
import type { Matrix, Point } from './geometry'
import type { Pair } from './room/outline'
import type { Hung } from './size'

export type { Screen }

/** From where to where something goes, across and up. */
export type Extent = Record<'left' | 'right' | 'low' | 'high', number>

/** How far down the shadow of the crown falls until it is on the wall behind the shelves,
 * soft edge and all, for a `k` of 1. None goes further than that, down or to the right. */
const REACH = 240
/** How far before the front of the shelves anything there stands. */
const FRONT = 60

/** Whether any of a box is in the picture, or so close beside it. The box is told by two of
 * its corners. This is asked about everything there is, for each picture of the room, so it
 * leaves nothing behind that takes up memory. */
export function isInSight(
  screen: Screen,
  from: Point,
  to: Point,
  beside = 0,
): boolean {
  const { eye, width, height, lens, aside, low } = screen
  const { ahead, right } = waysOf(screen)
  const long = eye * lens
  const [left, foot] = [aside - width / 2, low - height / 2]
  /** Whether any of it is on this side of an edge of the picture. That is where so many
   * steps ahead, to the right and up are nothing in all. */
  const isWithin = (far: number, across: number, up: number) => {
    const x = far * ahead[0] + across * right[0]
    const z = far * ahead[2] + across * right[2]
    const most =
      Math.max(x * from[0], x * to[0]) +
      Math.max(up * from[1], up * to[1]) +
      Math.max(z * (from[2] - eye), z * (to[2] - eye))
    return most > -beside
  }
  // It is out of sight if all of it is past one of them.
  return (
    isWithin(1, 0, 0) &&
    isWithin((left + width) / long, -1, 0) &&
    isWithin(-left / long, 1, 0) &&
    isWithin(-foot / long, 0, -1) &&
    isWithin((foot + height) / long, 0, 1)
  )
}

/**
 * Whether any of it is in the picture once it is moved by `model`, or near enough for its
 * shadow, which comes from the left and from above. All of this is on that wall, as one sees
 * more of it than of anything before it.
 *
 * The lamp over the shelves throws a shadow further to the right and down than one looks
 * past those edges of the picture. So from in front of them, what is out of sight over there
 * doesn't matter, and it is enough to look as far back as the thing itself goes: `back`.
 */
export function matters(
  screen: Screen,
  model: Matrix,
  { k, rear }: { k: number; rear: number },
  { left, right, low, high }: Extent,
  back = rear,
) {
  const x = model[12]
  const y = model[13]
  const z = model[14]
  if (screen.turned)
    return isInSight(
      screen,
      [left + x, low + y, rear + z],
      [right + x, high + y, FRONT * k + z],
      REACH * k,
    )
  const { eye, width, height, lens, aside, low: down } = screen
  /** How much one sees there for each pixel of the screen. */
  const wall = (eye - rear - z) / (eye * lens)
  const own = (eye - back - z) / (eye * lens)
  return (
    left + x < (width / 2 + aside) * own &&
    high + y > -(height / 2 + down) * own &&
    right + x > (aside - width / 2) * wall - REACH * k &&
    low + y < (height / 2 - down) * wall + REACH * k
  )
}

/**
 * From where to where across the screen one sees what is further back between two edges, once
 * those are moved by `model`. Nobody tilts their head here, so on the screen they go straight
 * up as well. Each of them only hides something from eyes that are further out than it is.
 */
export function between(
  screen: Screen,
  [left, right]: Edges,
  model: Matrix,
): Pair {
  const [aside, back] = [model[12], model[14]]
  const seen = ([x, z]: Pair) => seenAt(screen, [x + aside, 0, z + back]).left
  return [
    left[0] + aside > 0 ? seen(left) : -Infinity,
    right[0] + aside < 0 ? seen(right) : Infinity,
  ]
}

/** Whether a spot on the screen is on a box that goes from there to there, or on any side of
 * it that one sees, once it is moved by `shift`. */
export function isOnBox(
  screen: Screen,
  from: Point,
  to: Point,
  shift: Point,
  spot: [left: number, top: number],
) {
  const ray = rayOf(screen, spot)
  let [enters, leaves] = [0, Infinity]
  for (let i = 0; i < 3; i++) {
    const eyes = (i === 2 ? screen.eye : 0) - shift[i]
    const way = ray[i] || 1e-9
    const [a, b] = [(from[i] - eyes) / way, (to[i] - eyes) / way]
    enters = Math.max(enters, Math.min(a, b))
    leaves = Math.min(leaves, Math.max(a, b))
  }
  return enters < leaves
}

/** The same for the bookcase: on its front, as far as its top sticks out, or on the side that
 * one sees of it. */
export const isOn = (
  screen: Screen,
  { crown, foot, front, rear, wide }: Hung,
  shift: Point,
  spot: [left: number, top: number],
) => isOnBox(screen, [-wide, foot, rear], [wide, crown, front], shift, spot)
