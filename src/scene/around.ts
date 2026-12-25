import type { Point } from './geometry'
import { BORDER, UPRIGHT, WIDE, type Size } from './bricks/frame'

/** The most a frame takes up across: beside the books, below them, and one of
 * the small ones from the weeks before. */
const SLIM = 300
const BROAD = 390
const SMALL = 160
/** How far beside the picture they stay, in pixels, while the reader looks at the
 * books. Any nearer, and their shadow would fall next to those. */
const ASIDE = 38
/** How far back they stand, or hang on the wall. */
const BACK = -165
const BACK_WIDE = -105
const BACK_SMALL = -150
const WALL = -282
/** Room for the tab at the bottom of the screen, and above the wide frame. */
const TAB = 74
const OVER = 124
/** From one shelf to the next at the bottom, and between the small frames. */
const LOWEST = 420
const APART = 87
const BOARD = 36
/** Away from the books the reader stands further back, so that all of it is this
 * much smaller. */
const FURTHER = 0.82
/** What is left beside a picture that is looked at. On its other side there is
 * room for the edge of the books. */
const MARGIN = 18

const outer = (size: Size) => size.map((n) => n + 2 * BORDER)

/**
 * Where everything around the books is. There are three shelves: the books have
 * a picture on either side, and below them are two shelves of the same width.
 * `half` is how far a picture beside the books reaches from its middle, `tall` how
 * far up the one below them does, and `post` is where the upright beside the books
 * is, if there is one in sight.
 */
export function aroundOf(
  [width, height, eye]: number[],
  { k, deck }: { k: number; deck: number },
  post?: number,
) {
  const back = eye * (1 / FURTHER - 1)
  const [slim] = outer(UPRIGHT)
  const [broad, tall] = outer(WIDE)
  const unit = Math.min(SLIM * k, width * 0.9) / slim
  const wide = Math.min(BROAD * k, width * 0.94) / broad
  const small = Math.min(SMALL * k, width * 0.42) / broad
  const half = (slim * unit) / 2
  let side = ((width / 2 + ASIDE) * (eye - BACK * k)) / eye + half
  if (post) side = Math.max(post + 30 * k + half, Math.min(side, 2 * post))
  const ground = deck - (BOARD + OVER) * k - tall * wide
  const lowest = ground - (BOARD + LOWEST) * k
  const at = (x: number, y: number, z: number): Point => [x, y, z * k]
  // What hangs on the wall is further away, so it is a little larger.
  const far = (eye - WALL * k) / (eye - BACK_SMALL * k)
  const past = [-1, 1].flatMap((way) => {
    const x = (way * APART * small * broad) / SMALL
    return [
      {
        at: at(x * far, lowest + tall * small * 1.32, WALL),
        unit: small * far,
      },
      { at: at(x, lowest, BACK_SMALL), unit: small },
    ]
  })
  const foot = (TAB - height / 2) / FURTHER
  const row = (y: number) => ({ y, look: Math.max(0, foot - y) })
  const near = eye / (eye - BACK * k + back)
  const across = side + half - (width / 2 - MARGIN * k) / near
  return {
    side,
    half,
    tall: tall * wide,
    /** How far there is to look to either side, and how far back that is. */
    across: Math.max(across, side * 0.6),
    back,
    /** Each shelf: how high it is, and how far down that is to look. */
    rows: [{ y: deck, look: 0 }, row(ground), row(lowest)],
    frames: {
      day: { at: at(-side, deck, BACK), unit },
      own: { at: at(side, deck, BACK), unit },
      week: { at: at(0, ground, BACK_WIDE), unit: wide },
      ...{ past0: past[0], past1: past[2], past2: past[1], past3: past[3] },
    },
  }
}
export type Around = ReturnType<typeof aroundOf>
