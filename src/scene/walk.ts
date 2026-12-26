import { clamp, mix } from './easing'
import type { Point } from './geometry'

/** The bookcase, as far as it matters to the board beside it. */
type Bookcase = {
  k: number
  /** Where its right end is, and the floor that both of them stand on. */
  end: number
  floor: number
  /** The wall behind them. */
  rear: number
}
/** Where the board is on the page while that stands still, and how large. */
export type Spot = { left: number; top: number; width: number; height: number }

/** From the bookcase to the frame of the board. The stand takes up some of it. */
const APART = 128
/** Nothing of the bookcase, nor what sticks out at its top, is in sight at rest. */
const CLEAR = 24
/** How tall the stand is below the board, as a part of the board, and the least. */
const LEGS = 0.72
const SHORTEST = 300
/** What is left around the whole board while the reader sees all of it, and the
 * tab at the foot of the screen, which stays. */
const AROUND = 84
const TAB = 74
/** The floor goes on for a little more than one sees of it. */
const SPARE = 100
/** The reader always takes a step back, also where the board is a small one, but
 * not so far for a very long one that there would be nothing to make out. */
const LARGEST = 0.72
const SMALLEST = 0.2

/** By then the reader is as far back as they go, in front of the board, and from
 * then on they step closer. */
const BACK = 0.44
const THERE = 0.54
const CLOSER = 0.54
const EVEN = 0.78

// The turn itself is slow at both ends. So each of these only rests at the end
// that lies in the middle of it.
const slowing = (t: number) => Math.sin((Math.PI / 2) * clamp(t))
const gathering = (t: number) => 1 - Math.cos((Math.PI / 2) * clamp(t))
const swinging = (t: number) => (1 - Math.cos(Math.PI * clamp(t))) / 2

/** Evens the turn out a little, so that a tap is answered sooner and the whole
 * board stays in sight for longer. */
const evened = (t: number) =>
  t < 0.5 ? (2 * t) ** EVEN / 2 : 1 - (2 - 2 * t) ** EVEN / 2

/** Where the board stands beside the bookcase, and from where it is looked at. */
export function standing(
  { k, end, floor, rear }: Bookcase,
  [width, height, eye]: number[],
  spot: Spot,
) {
  // From in front of the board the far edge of its end is the last one sees of it.
  const past = (width / 2) * (1 - rear / eye) - width / 2 + spot.left + CLEAR
  const left = end + Math.max(APART * k, past)
  const legs = Math.max(SHORTEST, LEGS * Math.min(spot.height, height))
  const top = floor + legs + spot.height
  const near = Math.max(
    SMALLEST,
    Math.min(
      LARGEST,
      width / (spot.width + 2 * AROUND),
      (height - TAB) / (top - floor + 2 * AROUND),
    ),
  )
  const middle = Math.max(
    (top + floor - TAB / near) / 2,
    top + AROUND - height / 2 / near,
  )
  // From the wall to where the lower edge of the screen meets the floor by then.
  const seen = eye / near - ((middle - floor) * 2 * eye) / height - rear
  return {
    ...{ left, top, floor, width: spot.width, height: spot.height },
    /** The middle of the page, once the reader stands in front of it. */
    page: [left + width / 2 - spot.left, top + spot.top - height / 2],
    /** The middle of the view of all of it, and how large it is then. Its top is
     * always in sight. */
    whole: [left + spot.width / 2, middle],
    near,
    /** How deep each of the two pieces of the floor is. */
    deep: Math.max(0, seen + SPARE) / 2,
  }
}
export type Standing = ReturnType<typeof standing>

/**
 * How far everything is moved for a reader who has `turned` that part of the way
 * from the books to the board: across, up, and back. They step back from the books,
 * go past the end of the bookcase, see the whole board, and step closer to it.
 */
export function walk(
  { page, whole, near }: Standing,
  eye: number,
  turned: number,
): Point {
  const at = evened(clamp(turned))
  const closer = gathering((at - CLOSER) / (1 - CLOSER))
  const along = swinging(at / THERE)
  const away = slowing(at / BACK) * (1 - closer)
  const [x, y] = whole.map((n, i) => mix(n * along, page[i], closer))
  // As much smaller in each moment, or it would rush off at first.
  return [-x, -y, eye * (1 - near ** -away)]
}
