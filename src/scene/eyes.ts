import type { Matrix, Point } from './geometry'

/**
 * How the reader looks from where they stand. The scene is moved for where that is, so in
 * there their eyes are always at (0, 0, eye).
 */
export type Aim = {
  /** How far they have turned to the right, as an angle: 0 is straight at the wall with
   * the books, and a quarter turn is straight at the one with the board. */
  turned: number
  /** How long the lens is, of what it is in front of the books. Through half of that one
   * sees twice as much, and what is close looks so much larger than what is far. */
  lens: number
  /** How much further to the right and down than straight ahead the middle of the picture
   * is, in pixels. They keep their head level for it, so nothing leans: all of the picture
   * is only moved. */
  aside: number
  low: number
}
export const STRAIGHT_AHEAD: Aim = { turned: 0, lens: 1, aside: 0, low: 0 }
export const QUARTER = Math.PI / 2

/** The screen, and how far in front of the page the eyes are. */
export type Screen = { width: number; height: number; eye: number } & Aim

/** Which way is ahead, and which to the right. Up is always up. */
export type Ways = Record<'ahead' | 'right', Readonly<Point>>

const waysFor = (turned: number): Ways => {
  // To the last digit where they look straight at a wall.
  const [side, on] =
    turned === QUARTER ? [1, 0] : [Math.sin(turned), Math.cos(turned)]
  return { ahead: [side, 0, -on], right: [on, 0, side] }
}
/** Everything in a picture of the room is seen the same way, so that is worked out once. */
let last = { turned: 0, ways: waysFor(0) }
export function waysOf({ turned }: Pick<Aim, 'turned'>) {
  if (turned !== last.turned) last = { turned, ways: waysFor(turned) }
  return last.ways
}

/** Nothing is drawn that is closer to the eyes than this, in so many times the way to the
 * page. Through a wide lens one sees a wall beside oneself from closer by. */
const CLOSEST = 0.2

/** How the scene lands on the screen, for whoever sees that far. */
export function cameraOf(
  { eye, width, height, lens, aside, low, ...aim }: Screen,
  until: number,
): Matrix {
  const { ahead, right } = waysOf(aim)
  const [near, far] = [eye * CLOSEST * lens, eye * until]
  const deep = (far + near) / (far - near)
  const [wide, high] = [(2 * eye * lens) / width, (2 * eye * lens) / height]
  const [over, up] = [(2 * aside) / width, (2 * low) / height]
  /** Along one of the ways of the scene. */
  const column = (i: number, y = 0) => [
    wide * right[i] - over * ahead[i],
    high * y + up * ahead[i],
    deep * ahead[i],
    ahead[i],
  ]
  const [x, y, z] = [column(0), column(1, 1), column(2)]
  const from = z.map((n) => -eye * n)
  from[2] -= (2 * far * near) / (far - near)
  return new Float32Array([...x, ...y, ...z, ...from])
}

/** Which way a spot of the screen is from the eyes: as far ahead as one is long. */
export function rayOf(
  { eye, width, height, lens, aside, low, ...aim }: Screen,
  [left, top]: [left: number, top: number],
): Point {
  const { ahead, right } = waysOf(aim)
  const across = (left - width / 2 + aside) / (eye * lens)
  const up = (height / 2 - low - top) / (eye * lens)
  return [ahead[0] + across * right[0], up, ahead[2] + across * right[2]]
}

/** Where a spot of the scene lands on the screen, and how far ahead it is. */
export function seenAt(
  { eye, width, height, lens, aside, low, ...aim }: Screen,
  [x, y, z]: Point,
) {
  const { ahead, right } = waysOf(aim)
  const far = ahead[0] * x + ahead[2] * (z - eye)
  const near = (eye * lens) / far
  return {
    left: width / 2 - aside + (right[0] * x + right[2] * (z - eye)) * near,
    top: height / 2 - low - y * near,
    far,
    /** How many pixels one is long there. */
    near,
  }
}
