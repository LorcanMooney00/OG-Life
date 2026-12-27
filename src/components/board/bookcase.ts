import { readyLibrary } from '../../scene/library'
import type { Point } from '../../lib/hands/rest'

/** Whether that spot of the screen is on the bookcase, which the reader sees beside the
 * board from further away. The pictures that there are of the room until it is drawn have
 * none. */
export function isOnBookcase(view: HTMLElement, [x, y]: Point) {
  const library = readyLibrary()
  if (!library) return false
  const { left, top } = view.parentElement!.getBoundingClientRect()
  return library.isOnBookcase([x - left, y - top])
}

/** Goes there, as with the tab at the foot of the screen. */
export const goToBookcase = (view: HTMLElement) =>
  view.closest('.app-frame')?.querySelector<HTMLElement>('.hold-notch')?.click()
