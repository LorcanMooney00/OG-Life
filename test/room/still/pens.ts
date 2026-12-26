import { lightAt } from './along'
import { cutOut, each, at, lit, over, veil } from './dots'
import type { Look, Screen } from './scene'

/** How much of the ledge is in the picture of each: its width, and how far over and under
 * the edge of the board it goes. still.css has the same numbers. */
const WIDE = { blue: 132, green: 288, black: 104 }
const OVER = 18
const UNDER = 22
/** Less than that is only the noise that hides the steps of the screen. */
const NOISE = 0.03

/** What lies there, with its shadow on the ledge, in the light of the left end. As much as
 * the wood around it loses on the way there, still.css takes from it again. */
export function pensOf(
  look: Look,
  k: number,
  { board, pens, tilts }: Screen,
  wood: number[],
  pen: keyof typeof WIDE,
) {
  const wide = WIDE[pen]
  const piece = {
    from: [pens[pen]! - wide / 2, board[1] - OVER] as [number, number],
    size: [wide, OVER + UNDER] as [number, number],
    tilt: [0, tilts.down] as [number, number],
    on: 'pens' as const,
    dots: 2,
  }
  const [black, white] = [0, 1].map((behind) =>
    look({ ...piece, parts: ['pens', 'eraser'], behind }),
  )
  const parts: ['walnut', 'brass'] = ['walnut', 'brass']
  const shaded = look({ ...piece, parts })
  const free = look({ ...piece, parts, without: 'pens' })
  const shadow = each(free, (wood, x, y) => {
    const now = at(shaded, x, y)
    const shade = veil(wood, now)
    const isDarker = now[0] + now[1] + now[2] < wood[0] + wood[1] + wood[2]
    return isDarker && shade[3] > NOISE ? shade : [0, 0, 0, 0]
  })
  return each(over(cutOut(black, white), shadow), (dot, x) =>
    lit(dot, 1 / lightAt(wood, k, piece.from[0] + x / piece.dots)),
  )
}
