import type { Mover } from './mover'
import type { Point } from './rest'

/** How far an arrow goes, and a page: a little less than there is in sight. */
const LINE = 40
const PAGE = 0.875
/** How much larger or smaller a key makes the board, and one that is held down each time. */
const CLOSER = 1.25
const HELD = 1.08
/** How slowly the board follows. */
const SLOWLY = 90
/** What has a use of its own for these keys, and for those that make the board larger. */
const OWN = 'input, textarea, select, [contenteditable], dialog'
const WRITTEN =
  'input:not([type="checkbox"]), textarea, select, [contenteditable], dialog'
const PRESSED = 'button, summary, [role="button"]'

const ARROWS: Record<string, Point> = {
  ...{ ArrowLeft: [-1, 0], ArrowRight: [1, 0] },
  ...{ ArrowUp: [0, -1], ArrowDown: [0, 1] },
}
const PAGES: Record<string, number> = { PageUp: -1, PageDown: 1, ' ': 1 }
const ENDS: Record<string, number> = { Home: -Infinity, End: Infinity }
/** Larger, smaller, or 0 for its usual size. */
const SIZES: Record<string, number> = { '+': 1, '=': 1, '-': -1, '0': 0 }

type Pressed = Pick<
  KeyboardEvent,
  'key' | 'shiftKey' | 'altKey' | 'ctrlKey' | 'metaKey'
>

/**
 * How far a key moves the board, of which there is so much in sight: as far as in any
 * browser, or nothing if it does something else there. By pages it goes sideways where
 * there is nothing above or `below`.
 */
export function wayOf(e: Pressed, sight: Point, below: boolean) {
  const { key, shiftKey, altKey, ctrlKey, metaKey } = e
  const along = below ? 1 : 0
  const pages = (many: number): Point =>
    along ? [0, many * sight[1]] : [many * sight[0], 0]
  const arrow = ARROWS[key]
  if (arrow) {
    if (shiftKey || ctrlKey) return
    const [x, y] = arrow
    if (!altKey && !metaKey) return [x * LINE, y * LINE] as Point
    // On a Mac. The others go back and forth between pages of the browser.
    return y ? pages(y * (metaKey ? Infinity : PAGE)) : undefined
  }
  if (altKey || metaKey || (ctrlKey && !(key in ENDS))) return
  if (key in ENDS && !shiftKey) return pages(ENDS[key])
  if (!(key in PAGES) || (shiftKey && key !== ' ')) return
  return pages((shiftKey ? -1 : 1) * PAGES[key] * PAGE)
}

/** Whether it is meant for something on the board, and not for the board. */
export const isOwn = (key: string, on: Element) =>
  !!on.closest(OWN) || (key === ' ' && !!on.closest(PRESSED))

type Press = Pressed &
  Pick<KeyboardEvent, 'defaultPrevented' | 'preventDefault' | 'target'> &
  Partial<Pick<KeyboardEvent, 'repeat'>>

/** Makes the board larger or smaller by a key, around the middle of what is in sight, and
 * says whether that is what it was for. */
function size(e: Press, view: HTMLElement, mover: Mover) {
  const { key, altKey, ctrlKey, metaKey } = e
  // With one of these it is the browser that makes the page larger.
  if (!(key in SIZES) || altKey || ctrlKey || metaKey) return false
  if ((e.target as Element).closest(WRITTEN)) return false
  const sight = view.parentElement!.getBoundingClientRect()
  const { left, top, width, height } = sight
  const middle: Point = [left + width / 2, top + height / 2]
  const by = (e.repeat ? HELD : CLOSER) ** SIZES[key]
  if (key === '0') mover.come(middle)
  else mover.enlarge(by, middle, SLOWLY)
  return true
}

/** Moves the board by a key, or makes it larger or smaller, if that is what it is for. */
export function pressKey(e: Press, view: HTMLElement, mover: Mover) {
  if (e.defaultPrevented) return
  if (size(e, view, mover)) return e.preventDefault()
  if (isOwn(e.key, e.target as Element)) return
  const { clientWidth, clientHeight } = view.parentElement!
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
