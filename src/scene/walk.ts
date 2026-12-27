import { clamp, mix } from './easing'
import { QUARTER, STRAIGHT_AHEAD, waysOf, type Aim } from './eyes'
import { FURTHER } from './around'
import type { Point } from './geometry'
import { halfway } from './halfway'
import { aimedAt, goneBack, intoCorner, type Overall } from './overall'
import type { Plan } from './room/plan'
import type { Hung } from './size'

/** Where the board is on the screen for a reader who stands in front of it, and how large
 * it is for one who stands right before it. */
export type Spot = Record<'left' | 'top' | 'width' | 'height', number>
/** How the reader has it. */
export type Held = {
  spot: Spot
  /** How many times as large as that they have it. */
  zoom: number
  /** How far over the rail on the wall it ends. */
  above: number
  /** Whether they see more of the room than its wall. */
  overall?: Overall
}

/** What is in the middle of the view for whoever looks straight at the board, as if its wall
 * were flat, and from how far away it is seen. At 1 the reader is as close to the board as
 * to the page, so a pixel of that is one there. */
export type View = { x: number; y: number; far: number; overall?: Overall }
/** Where the eyes of the reader are in the room, and how they look from there. */
export type Pose = Aim & { at: Point }

/** From the bookcase to the corner of the room, and from there to the frame of the board. */
const APART = 330
/** How far the front of the board is from the wall. */
export const HUNG = 30
/** How high the rail on the wall is. Bookcase and board end at the same height over that,
 * the board at the height of the eyes, and a longer one goes further up. */
const RAIL = 560
/** How high the room is, if bookcase and board leave so much of the wall over themselves. */
const HIGH = 2080
const OVER = 300
/** Their eyes are never closer to the level of the floor than this, as a part of the height
 * of all that they see. */
const LEVEL = 0.32

/** Through the lens for all of the room one sees twice as much as through the usual one. It
 * is that one for whoever has the board, or the shelf, only this large. */
const WIDE = 0.5
const SMALL = 0.4
/** Nobody walks into the other wall. Whoever looks beyond the end of the board, or has it
 * small, stays so far from that and only looks further to the side. */
const NEAREST = 420
const STEADY = 1500
/** They come to a halt there on so much of the way. */
const SOFT = 160
/** In front of the shelf that counts from here on, as a part of how small they have it. */
const SOONER = 4

/** Halfway all of the bookcase is in sight, and all of the board, with so much of the wall
 * beside them. Or as much of the board as there is room for from the furthest place. */
const AROUND = 100
const FROM = [1500, 3200]

/** How long the lens is for whoever has something that many times as large as usual. */
export const lensFor = (size: number) => {
  const t = clamp((size - SMALL) / (1 - SMALL))
  return mix(WIDE, 1, t * t * (3 - 2 * t))
}

/** The one of two places that is further on, or a little more where they are close. */
function later(a: number, b: number, soft: number) {
  const more = a - b
  if (Math.abs(more) >= soft) return Math.max(a, b)
  return b + (more + soft) ** 2 / (4 * soft)
}

/** How much of the step back is done. By then the reader looks at no shelf any more, but at
 * the bookcase. */
export const BACK = 0.4
export const along = (turned: number) => {
  const t = clamp(turned / BACK)
  return t * (3 - 2 * Math.sqrt(t))
}

/** Where the board hangs, on the wall that meets the one with the bookcase in the corner. That
 * may still have its foot so much `higher` than the board, or lower. */
export function standing(
  { k, end, crown, foot, rear, wide }: Omit<Hung, 'size' | 'front' | 'ahead'>,
  [width, height, eye]: number[],
  { spot, zoom, above, overall }: Held,
  higher = 0,
) {
  const corner = end + APART * k
  const left = corner + APART * k
  const level = foot - higher
  const top = level + spot.height
  const rail = level - above
  const floor = rail - RAIL * k
  const ceiling = Math.max(floor + HIGH * k, Math.max(crown, top) + OVER * k)
  /** Whoever has it half as large sees twice as much. */
  const back = 1 / zoom
  const page: View = {
    x: left + (width / 2) * back - spot.left * back,
    y: top + spot.top * back - (height / 2) * back,
    far: back,
    overall,
  }

  const both: [number, number] = [
    corner + wide + AROUND * k,
    left - corner + spot.width + AROUND * k,
  ]
  const long = eye * WIDE
  const { away, turned } = halfway(
    both,
    width / 2 / long,
    FROM.map((n) => n * k),
  )
  const room = { k, floor, ceiling, corner, wall: rear }
  return {
    ...{ ...room, left, top, rail },
    ...{ width: spot.width, height: spot.height },
    /** The room for whoever has gone back as far as one can. */
    whole: intoCorner(
      room,
      [
        { far: both[0], top: crown },
        { far: both[1], top },
      ],
      [width, height, eye],
      WIDE,
    ),
    /** How far back the front of the board is. */
    plane: rear + HUNG * k,
    /** The page, once the reader stands in front of it. */
    page,
    /** The room with both of them, from halfway. */
    middle: {
      ...STRAIGHT_AHEAD,
      at: [corner - away, (floor + ceiling) / 2, rear + away],
      ...{ turned, lens: WIDE },
    } as Pose,
  }
}
export type Standing = ReturnType<typeof standing>

/** Where the reader stands who has that in front of them on the wall with the board, or who
 * has gone back from there to see the whole room. */
export function atBoard(
  { corner, floor, ceiling, k, plane, wall, whole }: Standing,
  { x, y, far, overall }: View,
  [, height, eye]: number[],
): Pose {
  const lens = lensFor(1 / far)
  /** From 0 at the usual size to 1 where they see all of the room. */
  const small = (1 - lens) / (1 - WIDE)
  const across = later(x, corner + mix(NEAREST, STEADY, small) * k, SOFT * k)
  const up = Math.min(
    ceiling - NEAREST * k,
    Math.max(y, floor + LEVEL * height * far),
  )
  const pose: Pose = {
    at: [corner + wall - plane - eye * lens * far, up, wall + across - corner],
    ...{ turned: QUARTER, lens },
    ...{ aside: (x - across) / far, low: (up - y) / far },
  }
  if (!overall) return pose
  return goneBack(pose, whole, overall, { corner, wall }, eye)
}

/** The same for whoever has that in front of them on the shelves, in the measure of those.
 * From where one looks around the shelves as usual everything is as straight as ever. In a
 * room with a corner on their right they stay as far from the other wall. */
export function atShelf(
  { x, y, far, overall }: View,
  { height, eye }: { height: number; eye: number },
  room?: Pick<Plan, 'corner' | 'floor' | 'ceiling' | 'k' | 'size' | 'wall'>,
  whole?: Pose,
): Pose {
  const lens = lensFor(1 / FURTHER / far)
  const small = (1 - lens) / (1 - WIDE)
  let [across, up] = [x, y]
  if (small && room) {
    const [corner, floor, ceiling, k] = (
      ['corner', 'floor', 'ceiling', 'k'] as const
    ).map((name) => room[name] / room.size)
    // Only bit by bit, as they stand right in front of it up to there.
    const part = clamp(small * SOONER)
    const most = corner - NEAREST * k
    const least = floor + LEVEL * height * far
    across = mix(x, -later(-x, -most, SOFT * k), part)
    up = mix(y, Math.min(ceiling - NEAREST * k, Math.max(y, least)), part)
  }
  const pose: Pose = {
    at: [across, up, eye * lens * far],
    ...{ turned: 0, lens, aside: (x - across) / far, low: (up - y) / far },
  }
  if (!overall || !room || !whole) return pose
  const there = whole.at.map((n) => n / room.size) as Point
  const walls = { corner: room.corner / room.size, wall: room.wall / room.size }
  return goneBack(pose, { ...whole, at: there }, overall, walls, eye)
}

/** Where the eyes are for whoever sees everything moved like that, and the other way round:
 * how it is moved for eyes that are there. */
export const eyesFor = ([x, y, z]: Point, eye: number): Point => [
  -x,
  -y,
  eye - z,
]

/** Where the two walls meet: how far across, and how far back. */
export type Walls = Pick<Standing, 'corner' | 'wall'>
/** The way from the books to the board: the room as one sees it from halfway, and how one
 * stands in front of the board. */
export type Path = Record<'middle' | 'page', Pose> & Walls

/** The way to a board that hangs like that, for somebody who then has `view` in front of
 * them. */
export const wayTo = (
  board: Standing,
  size: number[],
  view = board.page,
): Path => {
  const { corner, middle, wall } = board
  return { corner, middle, wall, page: atBoard(board, view, size) }
}

/** Goes from one to another by way of a third halfway, and never past any of them only to
 * come back again. */
function through(from: number, by: number, to: number, t: number) {
  const [up, on] = [by - from, to - by]
  const least = 2 * Math.min(Math.abs(up), Math.abs(on))
  /** How fast it goes there. */
  const speed =
    up * on > 0 ? Math.max(-least, Math.min(least, (up + on) / 2)) : 0
  const at = 2 * t - 1
  return by + speed * at + (at < 0 ? speed - up : on - speed) * at * at
}
/** The same for what looks even when each step takes the same part of it. */
const grown = (from: number, by: number, to: number, t: number) =>
  Math.exp(through(...([from, by, to].map(Math.log) as Point), t))

/** Goes in a curve that is at `by` halfway. */
const curve = (from: number, by: number, to: number, t: number) => {
  const at = 2 * t - 1
  return by + ((to - from) * at) / 2 + ((from + to) / 2 - by) * at * at
}

/**
 * How somebody sees the room who has gone that part of the way from the books to the board,
 * and who saw it like `from` before that. What is in the middle of their view goes along the
 * walls, and past the corner in a curve. They step back from it until they see the room,
 * turn with it, and step up to the board: all of it at once, from the first moment to the
 * last.
 */
export function walk(path: Path, from: Pose, gone: number): Pose {
  const { middle, page } = path
  const t = clamp(gone)
  if (!t) return from
  if (t === 1) return page
  const aim = (name: 'turned' | 'aside' | 'low') =>
    through(from[name], middle[name], page[name], t)
  const looks = { turned: aim('turned'), aside: aim('aside'), low: aim('low') }
  const { ahead } = waysOf(looks)
  /** How far off that is which they look at halfway: whatever is right before the corner
   * there. */
  const [x, , z] = waysOf(middle).ahead
  const [across, up, back] = middle.at
  // Where they look straight at first, and in the end.
  const [first, last] = [from, page].map((pose) => aimedAt(pose, path))
  const off =
    ((first.across + 3 * path.corner) / 4 - across) * x +
    ((last.back + 3 * path.wall) / 4 - back) * z
  const far = grown(first.far, off, last.far, t)
  return {
    ...looks,
    at: [
      curve(first.across, across + off * x, last.across, t) - far * ahead[0],
      through(from.at[1], up, page.at[1], t),
      curve(first.back, back + off * z, last.back, t) - far * ahead[2],
    ],
    lens: grown(from.lens, middle.lens, page.lens, t),
  }
}
