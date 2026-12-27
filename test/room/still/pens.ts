import { between, CORNER } from './along'
import { at, brightest, cutOut, each, lit, over, veil, type Dot } from './dots'
import type { Look, Screen } from './scene'

/** How much of the ledge is in the picture of each: its width, and how far over and under
 * the edge of the board it goes. still.css has the same numbers. */
const WIDE = { blue: 132, green: 288, black: 104 }
const OVER = 18
const UNDER = 22
/** Less than that is only the noise that hides the steps of the screen. */
const NOISE = 0.03

/** What lies there, with its shadow on the ledge, for a reader who is in front of the middle of
 * the board. It is as much lighter as still.css makes it darker there, which is as much as
 * the `wood` is darker than at its lightest place. */
export function pensOf(
  look: Look,
  k: number,
  { board, pens, tilts }: Screen,
  { wood, eye }: { wood: Dot[]; eye: number },
  pen: keyof typeof WIDE,
) {
  const wide = WIDE[pen]
  const most = brightest(wood)
  const piece = {
    from: [pens[pen]! - wide / 2, board[1] - OVER] as [number, number],
    size: [wide, OVER + UNDER] as [number, number],
    tilt: [(pens[pen]! - board[0] / 2) / eye, tilts.down] as [number, number],
    on: 'pens' as const,
    dots: 2,
  }
  const [black, white] = [0, 1].map((behind) =>
    look({ ...piece, parts: ['pens', 'eraser'], behind }),
  )
  const parts: ['walnut', 'brass'] = ['walnut', 'brass']
  const shaded = look({ ...piece, parts })
  const free = look({ ...piece, parts, without: ['pens'] })
  const shadow = each(free, (wood, x, y) => {
    const now = at(shaded, x, y)
    const shade = veil(wood, now)
    const isDarker = now[0] + now[1] + now[2] < wood[0] + wood[1] + wood[2]
    return isDarker && shade[3] > NOISE ? shade : [0, 0, 0, 0]
  })
  return each(over(cutOut(black, white), shadow), (dot, x) => {
    const place = (piece.from[0] + x / piece.dots - CORNER) / k
    const [, , , shade] = veil(most, between(wood, place))
    return lit(dot, 1 / (1 - shade))
  })
}
