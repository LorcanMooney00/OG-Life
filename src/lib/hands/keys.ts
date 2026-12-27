import type { Mover } from './mover'
import type { Point } from './rest'

/** How far an arrow goes, and a page: a little less than there is in sight. */
const LINE = 40
const PAGE = 0.875
/** How much larger or smaller a key makes it, and one that is held down each time. */
const CLOSER = 1.25
const HELD = 1.08
/** How slowly it follows. */
export const SLOWLY = 90

const ARROWS: Record<string, Point> = {
  ...{ ArrowLeft: [-1, 0], ArrowRight: [1, 0] },
  ...{ ArrowUp: [0, -1], ArrowDown: [0, 1] },
}
const PAGES: Record<string, number> = { PageUp: -1, PageDown: 1, ' ': 1 }
const ENDS: Record<string, number> = { Home: -Infinity, End: Infinity }
/** Larger, smaller, or 0 for its usual size. */
const SIZES: Record<string, number> = { '+': 1, '=': 1, '-': -1, '0': 0 }

export type Pressed = Pick<
  KeyboardEvent,
  'key' | 'shiftKey' | 'altKey' | 'ctrlKey' | 'metaKey'
>

/**
 * How far a key moves something, of which there is so much in sight: as far as in any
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

/** Whether it makes something larger or smaller. With one of the others held the browser
 * does so with the page. */
export const isSize = ({ key, altKey, ctrlKey, metaKey }: Pressed) =>
  key in SIZES && !altKey && !ctrlKey && !metaKey

/** Makes it larger or smaller by such a key, around the middle of what is in sight. */
export function sizeBy(
  { key, repeat }: Pick<KeyboardEvent, 'key'> & { repeat?: boolean },
  { left, top, width, height }: DOMRect,
  mover: Pick<Mover, 'enlarge'> & { come: (spot: Point) => void },
) {
  const middle: Point = [left + width / 2, top + height / 2]
  if (key === '0') return mover.come(middle)
  mover.enlarge((repeat ? HELD : CLOSER) ** SIZES[key], middle, SLOWLY)
}
