import { scaleOf } from '../../scene/bookcase'
import { HIGHER } from '../../scene/size'
import { APART } from '../../scene/walk'
import { placeOf } from './glide'
import type { Point } from './rest'

/** Whether that spot of the screen is on the bookcase, which the reader sees beside the
 * board from further away. */
export function isOnBookcase(view: HTMLElement, [x, y]: Point) {
  const place = placeOf()
  // The pictures that there are of the room until it is drawn have none.
  if (!place || !view.closest('[data-drawn]')) return false
  const page = view.parentElement!
  const { left, top } = page.getBoundingClientRect()
  const { spot, zoom } = place
  const { k } = scaleOf(page.clientWidth, page.clientHeight)
  // Both hang at the same height over the floor.
  const foot = spot.top + zoom * spot.height
  const down = y - top
  return (
    x - left < spot.left - zoom * APART * k &&
    down < foot &&
    down > foot - zoom * HIGHER * spot.height
  )
}

/** Goes there, as with the tab at the foot of the screen. */
export const goToBookcase = (view: HTMLElement) =>
  view.closest('.app-frame')?.querySelector<HTMLElement>('.hold-notch')?.click()
