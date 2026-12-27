import {
  isSize,
  sizeBy,
  SLOWLY,
  wayOf,
  type Pressed,
} from '../../lib/hands/keys'
import type { Mover } from './mover'

/** What has a use of its own for these keys, and for those that make the board larger. */
const OWN = 'input, textarea, select, [contenteditable], dialog'
const WRITTEN =
  'input:not([type="checkbox"]), textarea, select, [contenteditable], dialog'
const PRESSED = 'button, summary, [role="button"]'

/** Whether it is meant for something on the board, and not for the board. */
export const isOwn = (key: string, on: Element) =>
  !!on.closest(OWN) || (key === ' ' && !!on.closest(PRESSED))

type Press = Pressed &
  Pick<KeyboardEvent, 'defaultPrevented' | 'preventDefault' | 'target'> &
  Partial<Pick<KeyboardEvent, 'repeat'>>

/** Moves the board by a key, or makes it larger or smaller, if that is what it is for. */
export function pressKey(e: Press, view: HTMLElement, mover: Mover) {
  if (e.defaultPrevented) return
  const { key } = e
  const on = e.target as Element
  const page = view.parentElement!
  if (isSize(e) && !on.closest(WRITTEN)) {
    sizeBy(e, page.getBoundingClientRect(), mover)
    return e.preventDefault()
  }
  if (isOwn(key, on)) return
  const { clientWidth, clientHeight } = page
  const way = wayOf(e, [clientWidth, clientHeight], mover.isTall)
  if (!way) return
  e.preventDefault()
  mover.push(way, SLOWLY)
}

/** Has the board take the keys that are pressed on nothing in it, as when it was only just
 * opened, or after a click on the head of the page or on the tab. */
export function takeKeys(view: HTMLElement, mover: Mover) {
  const press = (e: KeyboardEvent) => {
    const isElsewhere = !view.contains(e.target as Node)
    if (isElsewhere && !document.querySelector('dialog[open]'))
      pressKey(e, view, mover)
  }
  window.addEventListener('keydown', press)
  return () => window.removeEventListener('keydown', press)
}
