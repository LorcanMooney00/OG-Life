import { CORNER, evened, rowOf } from './along'
import * as dots from './dots'
import type { Dots, Size } from './dots'
import type { Look, Piece, Screen } from './scene'

/** What there is in the picture of the frame besides its corners: so much beside the
 * board, over it and under it. still.css has the same numbers. */
const BESIDE = 26
const OVER = 8
const UNDER = 36
/** So far a corner goes on over the rail next to it, less and less of it, or one would see
 * where the veins of the ledge break off. */
const OVER_RAIL = 24
/** The grain of the wood comes again after so much, only a little higher each time, and
 * goes over into itself in this. Half of it is enough for what stands. */
const GRAIN = 420
const SHORT = GRAIN / 2
const JOINT = 60
/** The rails are cut from there on, and so far. That is what each kind of screen shows at the
 * start, with the middle of the board in the middle, so that nobody sees the grain change.
 * still.css has the same numbers. */
export const CUT = {
  narrow: { here: 426, long: 2 * GRAIN },
  wide: { here: 19, long: 4 * GRAIN },
}
/** Dots for a pixel. */
const FINE = 2
/** How wide the frame is over the board, with the fine line of brass at the end of that,
 * and how far under the board one sees the ledge from below. */
const EDGE = 18
const LINE = 4
const LIP = 25

/** Each kind of thing on the rails: the wood of the upper one and the fine line of brass on
 * that, the same at the foot, and the underside of the ledge. */
export type Along = Record<
  'top' | 'under' | 'wood' | 'line' | 'lip',
  dots.Dot[]
>

/** The colours that they have along the board, for a reader who has each place of it that far
 * beside the middle of the screen. */
export function railsAlong(
  look: Look,
  k: number,
  { board: [, h], tilts: { up, down } }: Screen,
  aside: (x: number) => number,
  without?: Piece['without'],
): Along {
  const row = (y: number, high: number) =>
    rowOf(look, k, { y, high, up: y < h / 2 ? up : down, aside }, without)
  return {
    ...{ top: row(-4, 16), under: row(15, 2) },
    ...{ wood: row(h - 12, 16), line: row(h - 17, 2), lip: row(h + 27, 4) },
  }
}

/**
 * The frame of the board with its ledge. What stands and the `corners` are in nine parts, as
 * a `border-image` has them. The two `rails` are one under the other, from a board that is
 * `long` enough for them. Those are as light all along as at the lightest place of `along`,
 * and still.css has the shade that lies over them. Inside is what the frame takes of the light
 * on the enamel.
 */
export function frameOf(
  { look, long, eye, k }: { look: Look; long: Look; eye: number; k: number },
  screen: Screen,
  along: Along,
  shade: (x: number, y: number) => dots.Dot,
  cut: (typeof CUT)['wide'],
) {
  const {
    board: [w, h],
    tilts: { side, up, down },
  } = screen
  const middle = cut.here + (cut.long - JOINT) / 2
  const asSeen = railsAlong(long, k, screen, (x) => (x - middle) / eye, ['sun'])
  /** What there is that far down the board, or over it. */
  const kindOf = (y: number): keyof Along | undefined => {
    const inside = Math.min(y, h - y)
    if (inside > EDGE) return
    const isLine = inside > EDGE - LINE
    if (y < h / 2) return isLine ? 'under' : 'top'
    if (isLine) return 'line'
    return y > h + LIP ? 'lip' : 'wood'
  }
  /** A part of it, from there on. */
  const seen = (
    [x, y]: Size,
    [wide, high]: Size,
    tilt: Piece['tilt'],
    {
      of = look,
      even = (dot) => dot,
      there = () => 1,
    }: {
      of?: Look
      even?: (dot: dots.Dot, x: number, y: number) => dots.Dot
      /** How much of it is there. Where that isn't all, it has no shade. */
      there?: (x: number) => number
    } = {},
  ) => {
    const [black, white] = [0, 1].map((behind) =>
      of({
        ...{ from: [x, y], size: [wide, high], dots: FINE },
        ...{ tilt, behind, parts: ['brass', 'walnut'] },
        without: ['pens', 'sun'],
      }),
    )
    const place = (i: number, j: number) =>
      [x + (i + 0.5) / FINE, y + (j + 0.5) / FINE] as const
    const wood = dots.each(dots.cutOut(black, white), (dot, i, j) => {
      const at = place(i, j)
      const [r, g, b, a] = Array.from(even(dot, ...at))
      return [r, g, b, a * there(at[0])]
    })
    return dots.over(
      wood,
      dots.each(wood, (_, i, j) => {
        const at = place(i, j)
        return there(at[0]) < 1 ? [0, 0, 0, 0] : shade(...at)
      }),
    )
  }
  const rail = (y: number, high: number, tilt: number) => {
    const from: Size = [cut.here - JOINT, y]
    const strip = seen(from, [cut.long + JOINT, high], [0, tilt], {
      of: long,
      even: (dot, x, y) => {
        const kind = kindOf(y)
        if (!kind) return dot
        return evened(dot, asSeen[kind], k, x, dots.brightest(along[kind]))
      },
    })
    return dots.across(strip, JOINT * FINE)
  }
  const post = (x: number, tilt: number) => {
    const from: Size = [x, h / 2 - SHORT / 2 - JOINT]
    return dots.downwards(
      seen(from, [BESIDE + CORNER, SHORT + JOINT], [tilt, 0]),
      JOINT * FINE,
    )
  }
  const wide = BESIDE + CORNER + OVER_RAIL
  const corner = (x: number, y: number, high: number, tilt: Piece['tilt']) =>
    seen([x, y], [wide, high], tilt, {
      there: (x) => {
        const over = (Math.min(x, w - x) - CORNER) / OVER_RAIL
        return over > 0 ? 1 - over * over * (3 - 2 * over) : 1
      },
    })
  const [right, foot] = [w + BESIDE - wide, h - CORNER]
  const [high, low] = [OVER + CORNER, CORNER + UNDER]
  const below = high + SHORT
  const at = ([wide, high]: Size, parts: [Dots, x: number, y: number][]) =>
    dots.together(
      [wide * FINE, high * FINE],
      parts.map(([part, x, y]) => [part, x * FINE, y * FINE]),
    )
  return {
    corners: at(
      [2 * wide, below + low],
      [
        [corner(-BESIDE, -OVER, high, [-side, up]), 0, 0],
        [corner(right, -OVER, high, [side, up]), wide, 0],
        [post(-BESIDE, -side), 0, high],
        [post(w - CORNER, side), wide + OVER_RAIL, high],
        [corner(-BESIDE, foot, low, [-side, down]), 0, below],
        [corner(right, foot, low, [side, down]), wide, below],
      ],
    ),
    rails: at(
      [cut.long, high + low],
      [
        [rail(-OVER, high, up), 0, 0],
        [rail(foot, low, down), 0, high],
      ],
    ),
  }
}
