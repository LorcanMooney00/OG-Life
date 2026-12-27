import type { Matrix, Point } from './geometry'
import type { Renderer } from './renderer'
import type { Hung } from './size'

/** What the reader sees all of it on, and how far they look down, if they do. */
export type Screen = Pick<Renderer, 'eye' | 'width' | 'height'> & {
  low?: number
}

/** From where to where something goes, across and up. */
export type Extent = Record<'left' | 'right' | 'low' | 'high', number>

/** How far down the shadow of the crown falls until it is on the wall behind the shelves,
 * soft edge and all, for a `k` of 1. None goes further than that, down or to the right. */
const REACH = 240

/**
 * Whether any of it is in the picture once it is moved by `model`, or near enough for its
 * shadow, which comes from the left and from above. All of this is on that wall, as one sees
 * more of it than of anything before it.
 *
 * The lamp over the shelves throws a shadow further to the right and down than one looks
 * past those edges of the picture. So from in front of them, what is out of sight over there
 * doesn't matter, and it is enough to look as far back as the thing itself goes: `back`.
 */
export function matters(
  { eye, width, height, low: down = 0 }: Screen,
  model: Matrix,
  { k, rear }: { k: number; rear: number },
  { left, right, low, high }: Extent,
  back = rear,
) {
  const [x, y, z] = [model[12], model[13], model[14]]
  const [wall, own] = [rear, back].map((at) => (eye - at - z) / eye)
  const [w, h] = [width / 2, height / 2]
  return (
    left + x < w * own &&
    high + y > -(h + down) * own &&
    right + x > -w * wall - REACH * k &&
    low + y < (h - down) * wall + REACH * k
  )
}

/** Whether a spot on the screen is on the bookcase, once that is moved by `shift`, for a
 * reader who sees it as a whole. It goes by its front, and as far as its top sticks out. */
export function isOn(
  { eye, width, height, low = 0 }: Screen,
  { crown, foot, front, wide }: Hung,
  [x, y, z]: Point,
  [left, top]: [number, number],
) {
  const far = (eye - z - front) / eye
  const across = (left - width / 2) * far - x
  const up = (height / 2 - low - top) * far - y
  return Math.abs(across) < wide && up < crown && up > foot
}
