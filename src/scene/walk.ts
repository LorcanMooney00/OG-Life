import { clamp, mix } from './easing'
import { QUARTER, STRAIGHT_AHEAD, waysOf, type Aim } from './eyes'
import { FURTHER } from './around'
import type { Point } from './geometry'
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
}

/** What is in the middle of the view for whoever looks straight at the board, as if its wall
 * were flat, and from how far away it is seen. At 1 the reader is as close to the board as
 * to the page, so a pixel of that is one there. */
export type View = { x: number; y: number; far: number }
/** Where the eyes of the reader are in the room, and how they look from there. */
export type Pose = Aim & { at: Point }

/** From the bookcase to the corner of the room, and from there to the frame of the board. */
const APART = 330
/** How far the front of the board is from the wall. */
export const HUNG = 30
/** How high the rail on the wall is. Bookcase and board end at the same height over that,
 * the board at the height of the eyes, and a longer one goes further up. */
const RAIL = 560
/** How high the room is, if the bookcase leaves so much of the wall over itself. */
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

/** Halfway they stand as far from one wall as from the other, and so far that both the
 * bookcase and the board are in sight, or as much of them as there is room for. */
const FROM = [1500, 2700]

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

export const poseBetween = (a: Pose, b: Pose, part: number): Pose => ({
  at: a.at.map((n, i) => mix(n, b.at[i], part)) as Point,
  turned: mix(a.turned, b.turned, part),
  lens: a.lens * (b.lens / a.lens) ** part,
  aside: mix(a.aside, b.aside, part),
  low: mix(a.low, b.low, part),
})

/** Where the board hangs, on the wall that meets the one with the bookcase in the corner. That
 * may still have its foot so much `higher` than the board, or lower. */
export function standing(
  { k, end, crown, foot, rear, wide }: Hung,
  [width, height, eye]: number[],
  { spot, zoom, above }: Held,
  higher = 0,
) {
  const corner = end + APART * k
  const left = corner + APART * k
  const level = foot - higher
  const top = level + spot.height
  const rail = level - above
  const floor = rail - RAIL * k
  const ceiling = Math.max(floor + HIGH * k, crown + OVER * k)
  /** Whoever has it half as large sees twice as much. */
  const back = 1 / zoom
  const page: View = {
    x: left + (width / 2) * back - spot.left * back,
    y: top + spot.top * back - (height / 2) * back,
    far: back,
  }

  const slope = width / 2 / (eye * WIDE)
  const most = Math.max(corner + wide, left + spot.width - corner)
  const [near, far] = FROM.map((n) => n * k)
  const away = Math.max(near, Math.min(far, (most * (1 + slope)) / (2 * slope)))
  return {
    ...{ k, left, top, floor, ceiling, rail, corner, wall: rear },
    ...{ width: spot.width, height: spot.height },
    /** How far back the front of the board is. */
    plane: rear + HUNG * k,
    /** The page, once the reader stands in front of it. */
    page,
    /** The room with both of them, from halfway. */
    middle: {
      ...STRAIGHT_AHEAD,
      at: [corner - away, (floor + ceiling) / 2, rear + away],
      ...{ turned: QUARTER / 2, lens: WIDE },
    } as Pose,
  }
}
export type Standing = ReturnType<typeof standing>

/** Where the reader stands who has that in front of them on the wall with the board. */
export function atBoard(
  { corner, floor, ceiling, k, plane, wall }: Standing,
  { x, y, far }: View,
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
  return {
    at: [corner + wall - plane - eye * lens * far, up, wall + across - corner],
    ...{ turned: QUARTER, lens },
    ...{ aside: (x - across) / far, low: (up - y) / far },
  }
}

/** The same for whoever has that in front of them on the shelves, in the measure of those.
 * From where one looks around the shelves as usual everything is as straight as ever. In a
 * room with a corner on their right they stay as far from the other wall. */
export function atShelf(
  { x, y, far }: View,
  { height, eye }: { height: number; eye: number },
  room?: Pick<Plan, 'corner' | 'floor' | 'ceiling' | 'k' | 'size'>,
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
  return {
    at: [across, up, eye * lens * far],
    ...{ turned: 0, lens, aside: (x - across) / far, low: (up - y) / far },
  }
}

/** Where the eyes are for whoever sees everything moved like that, and the other way round:
 * how it is moved for eyes that are there. */
export const eyesFor = ([x, y, z]: Point, eye: number): Point => [
  -x,
  -y,
  eye - z,
]

/** The way from the books to the board: the room as one sees it from halfway, and how one
 * stands in front of the board. And where the two walls meet. */
export type Path = Record<'middle' | 'page', Pose> &
  Pick<Standing, 'corner' | 'wall'>

/** How far off that is which they look at. */
const farFrom = ({ at: [x, , z] }: Pose, { corner, wall }: Corner) => ({
  books: z - wall,
  board: corner - x,
  /** Where the two meet. */
  both: Math.hypot(corner - x, z - wall),
})
type Corner = Pick<Path, 'corner' | 'wall'>

/**
 * How somebody sees the room who has `turned` that part of the way from the books to the
 * board, and who saw it like `from` before that. What is in the middle of their view goes
 * along the walls, and around the corner in a curve. They step back from it until they see
 * the room, turn with it, and step up to the board: all of it at once, from the first moment
 * to the last.
 */
export function walk(path: Path, from: Pose, turned: number): Pose {
  const { middle, page, corner, wall } = path
  const t = clamp(turned)
  const [a, b, c] = [(1 - t) ** 2, 2 * t * (1 - t), t ** 2]
  /** A curve that begins and ends there, and goes through what is halfway. */
  const by = (p: number, q: number, r: number) =>
    a * p + b * (2 * q - (p + r) / 2) + c * r
  /** The same for what looks even when each step takes the same part of it. */
  const grown = (...all: Point) => Math.exp(by(...(all.map(Math.log) as Point)))
  const aim = (name: 'turned' | 'aside' | 'low') =>
    by(from[name], middle[name], page[name])

  const far = grown(
    farFrom(from, path).books,
    farFrom(middle, path).both,
    farFrom(page, path).board,
  )
  const looks = { turned: aim('turned'), aside: aim('aside'), low: aim('low') }
  const { ahead } = waysOf(looks)
  const [x, z] = [
    a * from.at[0] + (b + c) * corner,
    (a + b) * wall + c * page.at[2],
  ]
  return {
    ...looks,
    at: [
      x - far * ahead[0],
      by(from.at[1], middle.at[1], page.at[1]),
      z - far * ahead[2],
    ],
    lens: grown(from.lens, middle.lens, page.lens),
  }
}
