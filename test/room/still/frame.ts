import { CORNER, evened, rowOf } from './along'
import * as dots from './dots'
import type { Dot, Dots, Size } from './dots'
import type { Look, Piece, Screen } from './scene'

/** What there is in the pictures of the frame besides the board: so much beside it, over it
 * and under it. still.css has the same numbers. */
const BESIDE = 26
const OVER = 8
const UNDER = 36
/** So far a corner goes on over the wood next to it, less and less of it, as that is in the
 * shade of the brass there. */
const ON_WOOD = 24
/** The rails are cut from there on, and so far. That is what each kind of screen shows at the
 * start, on nearly every board, so that nobody sees the grain change. Further along a wide one
 * the same comes again, so there can be nothing of a corner in it. still.css has the same
 * numbers. */
export const CUT = {
  narrow: { here: 300, long: 1260 },
  // The ring at the end of the corner stands out a little further.
  wide: { here: CORNER + 2, long: 1880 },
}
/** The sides are cut from the corner at the foot up, and so far. The highest board that has
 * one of them in sight at the start is no longer than that. */
const SIDES = 1100
/** In this the wood goes over into what comes again there. */
const JOINT = 32
/** How high a board is that has sides like that, and how high one is that shows how light the
 * upper rail gets. */
export const TALL = SIDES + 2 * CORNER + ON_WOOD
export const HIGHER = 1000
/** Dots for a pixel. */
const FINE = 2
/** How wide the frame is over the board, with the fine line of brass at the end of that,
 * and how far under the board one sees the ledge from below. */
const EDGE = 18
const LINE = 4
const LIP = 25

/** Each kind of thing on the rails: the wood of the upper one and the fine line of brass on
 * that, the same at the foot, and the underside of the ledge. */
export type Along<T = Dot[]> = Record<
  'top' | 'under' | 'wood' | 'line' | 'lip',
  T
>

/** A board to take a part of the frame from. */
export type Part = { look: Look; screen: Screen }
/** What the frame takes of the light on its enamel, see `shadeOn`. */
type Shade = (x: number, y: number) => Dot

/** The colours that they have along the board, for a reader who has each place of it that far
 * beside the middle of the screen. */
export function railsAlong(
  { look, screen }: Part,
  k: number,
  aside: (x: number) => number,
  without?: Piece['without'],
): Along {
  const {
    board: [, h],
    tilts: { up, down },
  } = screen
  const row = (y: number, high: number) =>
    rowOf(look, k, { y, high, up: y < h / 2 ? up : down, aside }, without)
  return {
    ...{ top: row(-4, 16), under: row(15, 2) },
    ...{ wood: row(h - 12, 16), line: row(h - 17, 2), lip: row(h + 27, 4) },
  }
}

/** The lightest that each of them gets, here or on a higher board. */
export function lightestOf(along: Along, higher: Partial<Along>) {
  const most = (kind: keyof Along) =>
    dots.brightest([...along[kind], ...(higher[kind] ?? [])])
  return {
    ...{ top: most('top'), under: most('under') },
    ...{ wood: most('wood'), line: most('line'), lip: most('lip') },
  }
}

type From = { at: Size; size: Size; tilt: Piece['tilt'] }
const middleOf = (from: number, i: number) => from + (i + 0.5) / FINE

/** The wood and the brass that is there, and nothing of what is behind it. */
function cutFrom(look: Look, { at, size, tilt }: From, isSunny = false) {
  const [black, white] = [0, 1].map((behind) =>
    look({
      ...{ from: at, size, dots: FINE, tilt, behind },
      parts: ['brass', 'walnut'],
      without: isSunny ? ['pens'] : ['pens', 'sun'],
    }),
  )
  return dots.cutOut(black, white)
}

/** What comes again and again would have a corner in the middle of the board. */
function hasNoCorner(from: number, to: number, long: number) {
  if (from < CORNER || to > long - CORNER)
    throw new Error(`From ${from} to ${to} there is a corner of the frame`)
}

/** Puts parts into a picture that is so large, each at its place there. */
const together = ([wide, high]: Size, parts: [Dots, x: number, y: number][]) =>
  dots.together(
    [wide * FINE, high * FINE],
    parts.map(([part, x, y]) => [part, x * FINE, y * FINE]),
  )

/**
 * The corners of the board, one in each corner of a picture in nine parts, as a
 * `border-image` has them. Between them is only what the frame takes of the light on the
 * enamel.
 */
export function cornersOf({ look, screen }: Part, shade: Shade) {
  const {
    board: [w, h],
    tilts: { side, up, down },
  } = screen
  /** How much of it there is, so far past the end of the brass. */
  const left = (past: number) => {
    const over = Math.min(1, Math.max(0, past / ON_WOOD))
    return 1 - over * over * (3 - 2 * over)
  }
  const corner = (at: Size, size: Size, tilt: Piece['tilt']) =>
    dots.each(cutFrom(look, { at, size, tilt }), ([r, g, b, a], i, j) => {
      const [x, y] = [middleOf(at[0], i), middleOf(at[1], j)]
      const across = left(Math.min(x, w - x) - CORNER)
      const wood = [r, g, b, a * across * left(Math.min(y, h - y) - CORNER)]
      // The rails have their own shade.
      return across < 1 ? wood : dots.overDot(wood, shade(x, y))
    })
  const wide = BESIDE + CORNER + ON_WOOD
  const [high, low] = [OVER + CORNER + ON_WOOD, CORNER + UNDER]
  const [right, foot] = [w + BESIDE - wide, h - CORNER]
  const between = 4
  const beside = (from: number) =>
    dots.made(wide * FINE, between * FINE, (i) =>
      shade(middleOf(from, i), h / 2),
    )
  return together(
    [2 * wide, high + between + low],
    [
      [corner([-BESIDE, -OVER], [wide, high], [-side, up]), 0, 0],
      [corner([right, -OVER], [wide, high], [side, up]), wide, 0],
      [beside(-BESIDE), 0, high],
      [beside(right), wide, high],
      [corner([-BESIDE, foot], [wide, low], [-side, down]), 0, high + between],
      [corner([right, foot], [wide, low], [side, down]), wide, high + between],
    ],
  )
}

/** The wood of its two sides, one beside the other, in the light that is there. Whatever is
 * written on the board, that begins at the foot. */
export function sidesOf({ look, screen: { board, tilts } }: Part) {
  const [w, h] = board
  const wide = OVER + EDGE
  const from = h - CORNER - SIDES
  hasNoCorner(from, h - CORNER, h)
  const [left, right] = [-1, 1].map((way) => {
    const at: Size = [way < 0 ? -OVER : w - EDGE, from]
    const size: Size = [wide, SIDES]
    const side = cutFrom(look, { at, size, tilt: [way * tilts.side, 0] }, true)
    return dots.endless(side, JOINT * FINE, true)
  })
  return together(
    [2 * wide, SIDES],
    [
      [left, 0, 0],
      [right, wide, 0],
    ],
  )
}

/**
 * The two rails, one under the other, from a board that is long enough for them. They are as
 * light all along as at their lightest place, and still.css has the shade that lies over
 * them.
 */
export function railsOf(
  long: Part,
  shade: Shade,
  { k, eye }: { k: number; eye: number },
  lightest: Along<Dot>,
  cut: (typeof CUT)['wide'],
) {
  const {
    board: [w, h],
    tilts: { up, down },
  } = long.screen
  hasNoCorner(cut.here, cut.here + cut.long, w)
  const middle = cut.here + cut.long / 2
  const asSeen = railsAlong(long, k, (x) => (x - middle) / eye, ['sun'])
  /** What there is that far down the board, or over it. */
  const kindOf = (y: number): keyof Along | undefined => {
    const inside = Math.min(y, h - y)
    if (inside > EDGE) return
    const isLine = inside > EDGE - LINE
    if (y < h / 2) return isLine ? 'under' : 'top'
    if (isLine) return 'line'
    return y > h + LIP ? 'lip' : 'wood'
  }
  const rail = (y: number, high: number, tilt: number) => {
    const at: Size = [cut.here, y]
    const size: Size = [cut.long, high]
    const wood = cutFrom(long.look, { at, size, tilt: [0, tilt] })
    const strip = dots.each(wood, (dot, i, j) => {
      const [x, y] = [middleOf(at[0], i), middleOf(at[1], j)]
      const kind = kindOf(y)
      const even = kind ? evened(dot, asSeen[kind], k, x, lightest[kind]) : dot
      return dots.overDot(even, shade(x, y))
    })
    return dots.endless(strip, JOINT * FINE)
  }
  const [high, low] = [OVER + CORNER, CORNER + UNDER]
  return together(
    [cut.long, high + low],
    [
      [rail(-OVER, high, up), 0, 0],
      [rail(h - CORNER, low, down), 0, high],
    ],
  )
}
