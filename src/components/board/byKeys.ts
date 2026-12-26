import type { Mover } from './mover'
import type { Point } from './rest'

/** How far an arrow goes, and a page: a little less than there is in sight. */
const LINE = 40
const PAGE = 0.875
/** How slowly the board follows. */
const SLOWLY = 90
/** What has a use of its own for these keys. */
const OWN = 'input, textarea, select, [contenteditable], dialog'
const PRESSED = 'button, summary, [role="button"]'

const ARROWS: Record<string, Point> = {
  ...{ ArrowLeft: [-1, 0], ArrowRight: [1, 0] },
  ...{ ArrowUp: [0, -1], ArrowDown: [0, 1] },
}
const PAGES: Record<string, number> = { PageUp: -1, PageDown: 1, ' ': 1 }
const ENDS: Record<string, number> = { Home: -Infinity, End: Infinity }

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
  Pick<KeyboardEvent, 'defaultPrevented' | 'preventDefault' | 'target'>

/** Moves the board by a key, if that is what it is for. */
export function pressKey(e: Press, view: HTMLElement, mover: Mover) {
  if (e.defaultPrevented || isOwn(e.key, e.target as Element)) return
  const { clientWidth, clientHeight } = view.parentElement!
  const way = wayOf(e, [clientWidth, clientHeight], mover.end()[1] > 1)
  if (!way) return
  e.preventDefault()
  mover.push(way, 'keydown', SLOWLY)
}
