import { clamp, mix } from './easing'
import { QUARTER, STRAIGHT_AHEAD, waysOf } from './eyes'
import type { Point } from './geometry'
import type { Plan } from './room/plan'
import type { Pose, Walls } from './walk'

/** How much somebody sees of the room as a whole, who has the board or the shelves as small as
 * they get: from 0, straight at one of the walls, to 1, right into the corner between both. And
 * how far they look beside that by hand, in pixels to the right and down. */
export type Overall = { part: number; look: readonly [number, number] }

/** From so much on they have both walls before them, and are in front of neither. */
const BOTH = 0.5
export const seesBoth = (overall?: Overall) => !!overall && overall.part >= BOTH

/** Right into the corner, halfway between both walls. */
export const HALF_TURNED = QUARTER / 2

type Corner = 'corner' | 'wall' | 'floor' | 'ceiling' | 'k'

/** They stand no closer to either wall than this, for a `k` of 1. */
const NEAREST = 1500

/** Where the eyes look straight at, on whichever wall that is: how far across and back, and
 * how far off. */
export function aimedAt({ at, turned }: Pose, { corner, wall }: Walls) {
  const [x, , z] = waysOf({ turned }).ahead
  const far = Math.min(
    x > 0 ? (corner - at[0]) / x : Infinity,
    z < 0 ? (wall - at[2]) / z : Infinity,
  )
  return { far, across: at[0] + far * x, back: at[2] + far * z }
}

/** What hangs there stays so far from the top of the screen, for the head of the page. */
const HEAD = 72

/** All of both would be small, most of all on a phone that is held upright. So they stand closer
 * than that, as if the screen was so many times as wide: in a window that is wider than high, and
 * in one that is twice as high as wide. */
const [LYING, UPRIGHT] = [1.15, 1.5]
export const widerThan = (width: number, height: number) =>
  mix(LYING, UPRIGHT, clamp(2 * (1 - width / height)))

/** How far along its wall something goes from the corner, and how high it is. */
export type Hangs = { far: number; top: number }

/**
 * Where to stand for both walls to be as far away, and to look at the corner from there with
 * what hangs on each of them in sight: all of the bookcase, and the board but for its far end,
 * which they look aside for. The bookcase takes up less of its wall than the board does. So the
 * corner isn't in the middle, but nobody turns away from it for that, see `Aim`.
 */
export function intoCorner(
  { corner, wall, floor, ceiling, k }: Pick<Plan, Corner>,
  hangs: [first: Hangs, second: Hangs],
  [width, height, eye]: number[],
  lens: number,
): Pose {
  const long = eye * lens
  const eyes = (floor + ceiling) / 2
  const [first, second] = hangs.map(({ far }) => far)
  // Something so far along a wall is seen `long * far / (2 * away - far)` beside the corner.
  const wide = width * widerThan(width, height)
  const [sum, slope] = [(first + second) * (1 + wide / long), wide / long]
  const all =
    sum + Math.sqrt(sum * sum - 4 * slope * (slope + 2) * first * second)
  // Its far end is the closest to the eyes, and looks the highest.
  const free = Math.max(height / 2 - HEAD, height / 4)
  const high = hangs.map(
    ({ far, top }) => (far + (Math.SQRT2 * (top - eyes) * long) / free) / 2,
  )
  const away = Math.max(NEAREST * k, all / slope / 4, ...high)
  const beside = (far: number) => (long * far) / (2 * away - far)
  return {
    ...STRAIGHT_AHEAD,
    at: [corner - away, eyes, wall + away],
    ...{ turned: HALF_TURNED, lens },
    // The bookcase stays in sight for that.
    aside: Math.min(
      (beside(second) - beside(first)) / 2,
      width / 2 - beside(first),
    ),
  }
}

/** How somebody looks who has gone so much of the way from there to where they see the
 * `whole` room. */
export function goneBack(
  from: Pose,
  whole: Pose,
  { part, look }: Overall,
  walls: Walls,
  eye: number,
): Pose {
  const by = (a: number, b: number) => mix(a, b, part)
  const [a, b] = [from, whole].map((pose) => aimedAt(pose, walls))
  const turned = by(from.turned, whole.turned)
  const { ahead } = waysOf({ turned })
  // As much further in each step, as with all that gets smaller.
  const far = a.far * (b.far / a.far) ** part
  return {
    at: [
      by(a.across, b.across) - far * ahead[0],
      by(from.at[1], whole.at[1]),
      by(a.back, b.back) - far * ahead[2],
    ] as Point,
    // They only turn their head for what is beside it.
    turned: turned + part * Math.atan(look[0] / (eye * whole.lens)),
    lens: from.lens * (whole.lens / from.lens) ** part,
    aside: by(from.aside, whole.aside),
    low: by(from.low, whole.low) + part * look[1],
  }
}

/** Whoever pinches on from where all of one wall was in sight goes back into the room. That
 * begins a little before, and ends once it is so many times smaller. */
const SOONER = 1.2
export const DEEPER = 1.6

/** How much of that is done for whoever has it that large, if it was in sight as a whole at
 * `whole` of its usual size. */
export function partOf(size: number, whole: number) {
  const t = clamp(Math.log((whole * SOONER) / size) / Math.log(SOONER * DEEPER))
  return t > 1 - 1e-6 ? 1 : t * t * (3 - 2 * t)
}
