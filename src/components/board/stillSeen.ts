import { scaleOf } from '../../scene/bookcase'
import { eyeAt } from '../../scene/renderer'
import { HIGHER } from '../../scene/size'
import { atBoard, standing } from '../../scene/walk'
import type { Place } from './place'

export type Screen = [width: number, height: number]
export type Spot = [across: number, down: number]

/** The rail on the wall is so many pixels under the board. */
export const RAIL = 132

/**
 * How a reader sees the room who has the board at that place, by the same rules as the scene.
 * Whatever is before the board or behind it looks larger or smaller than that, around the
 * spot that is straight ahead of their eyes. That is the middle of the screen, unless they
 * would have to stand in the other wall or under the floor for it.
 */
export function seenFrom(
  { spot, zoom, scale, middle }: Place,
  [width, height]: Screen,
) {
  const { k } = scaleOf(width, height)
  const eye = eyeAt(width, height)
  // All that counts of the bookcase is how high it is, as the ceiling goes by that.
  const crown = HIGHER * spot.height
  const bookcase = { k, crown, ...{ end: 0, wide: 0, foot: 0, rear: 0 } }
  const size = [width, height, eye]
  const board = standing(bookcase, size, { spot, zoom, above: RAIL })
  const { page } = board
  const far = page.far / scale
  const y = page.y + (middle - height / 2) * (far - page.far)
  const { lens, aside, low } = atBoard(board, { ...page, y, far }, size)

  const ahead: Spot = [width / 2 - aside, height / 2 - low]
  const corner: Spot = [
    width / 2 + (spot.left - width / 2) * scale,
    middle + (spot.top - middle) * scale,
  ]
  return {
    k,
    /** That spot of the screen. */
    ahead,
    /** And the one of the board that is there, from its corner and in its own pixels. */
    on: ahead.map((n, i) => (n - corner[i]) / (zoom * scale)) as Spot,
    /** How far the reader is from the board. */
    off: eye * lens * far,
    /** How large something looks that is so far before it. */
    seen: (before: number) => 1 / (far - before / (eye * lens)),
  }
}
