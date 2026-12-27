import { isSize, sizeBy, SLOWLY, wayOf } from '../../lib/hands/keys'
import type { ShelfMover } from './shelfMover'

/** What has a use of its own for a key: a button that has the focus is pressed with it. */
const PRESSED = 'button, a, input'

/**
 * Makes the shelves larger and smaller with the keys + and -, and has them as usual again
 * with 0, for which they `come` back. At any other size than the usual one the arrows move
 * them.
 */
export function byKeys(
  host: HTMLElement,
  mover: ShelfMover,
  { isCovered, come }: { isCovered: () => boolean; come: () => void },
) {
  const press = (e: KeyboardEvent) => {
    if (e.defaultPrevented || isCovered()) return
    if (isSize(e)) {
      e.preventDefault()
      const enlarge = mover.enlarge.bind(mover)
      return sizeBy(e, host.getBoundingClientRect(), { enlarge, come })
    }
    const isPress = e.key === ' ' && (e.target as Element).closest?.(PRESSED)
    if (!mover.isFree || isPress) return
    const way = wayOf(e, [host.clientWidth, host.clientHeight], true)
    if (!way) return
    e.preventDefault()
    mover.push(way, SLOWLY)
  }
  window.addEventListener('keydown', press)
  return () => window.removeEventListener('keydown', press)
}
