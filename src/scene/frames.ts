import type { Point } from './geometry'
import { BORDER, UPRIGHT, WIDE, type Size } from './bricks/frame'

/** The most a frame takes up across, the upright ones and the wide one. */
const SLIM = 334
const BROAD = 390
/** How far beside the picture they stay, in pixels, while the reader looks at the
 * books. Any nearer, and their shadow would fall next to those. */
const ASIDE = 38
/** How far back they stand on the shelf, those two and the wide one. */
const BACK = -165
const BACK_WIDE = -105
/** Room for the tab at the bottom of the screen, and above the wide frame. */
const TAB = 74
const OVER = 124

const outer = (size: Size) => size.map((n) => n + 2 * BORDER)

/**
 * Where the pictures of bricks stand: one on either side of the books, and one
 * on a shelf below them. `half` is how far the books reach from the middle, and
 * `post` is where the upright beside them is, if there is one in sight.
 */
export function framesOf(
  [width, height, eye]: number[],
  { k, deck }: { k: number; deck: number },
  post?: number,
) {
  const [slim] = outer(UPRIGHT)
  const [broad, tall] = outer(WIDE)
  const unit = Math.min(SLIM * k, width * 0.9) / slim
  const wide = Math.min(BROAD * k, width * 0.94) / broad
  const half = (slim * unit) / 2
  let side = ((width / 2 + ASIDE) * (eye - BACK * k)) / eye + half
  if (post) side = Math.max(post + 30 * k + half, Math.min(side, 2 * post))
  const ground = deck - (36 + OVER) * k - tall * wide
  const at = (x: number, y: number, z: number): Point => [x, y, z * k]
  return {
    ground,
    side,
    half,
    /** How far across and down there is to look. A little of the books stays. */
    reach: [
      side - (post ? 0 : 12 * k),
      Math.max(0, TAB - height / 2 - ground),
    ] as const,
    frames: {
      day: { at: at(-side, deck, BACK), unit },
      own: { at: at(side, deck, BACK), unit },
      week: { at: at(0, ground, BACK_WIDE), unit: wide },
    },
  }
}
