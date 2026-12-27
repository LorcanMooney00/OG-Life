import { isByHand } from '../../lib/hands/dropPress'
import { ignoreSecondTap } from '../../lib/onePress'

/** Whoever has tapped to come closer is there by then. Many tap twice for that. */
const WALKED = 700
/** What a tap opens, however small it is. */
const ALBUM = '.shelf-album'
/** And what a click does. A finger is wider than a small book, and would often open the one
 * beside it. */
const BOOKS = '.book-slot > button:first-child, ' + ALBUM

type Spot = [x: number, y: number]

/** What there is to know of shelves that a hand may have made larger or smaller. */
type Shelves = {
  /** Whether one has. At their usual size all of this is up to `lookAround`. */
  isFree: () => boolean
  isSmall: () => boolean
  /** Whether that is about something else, like the tab at the foot. */
  isElsewhere: (on: Element) => boolean
  isOnBoard: (spot: Spot) => boolean
  /** Goes to the board, or up to what is at that spot. */
  turn: () => void
  come: (spot: Spot) => void
}

/**
 * On the board beside small shelves a tap or a click goes there, and where it opens nothing
 * it walks up to that spot. Neither of them presses anything. Keys and screen readers press
 * what they are on, however small.
 */
export function comeCloser(
  host: HTMLElement,
  { isFree, isSmall, isElsewhere, isOnBoard, turn, come }: Shelves,
) {
  /** Whether the press that goes on now is on the board, or anywhere else that is only
   * to be gone to. */
  let isBeside = false
  let isFar = false
  let tapped = -Infinity

  const isShelf = (e: Event) => isFree() && !isElsewhere(e.target as Element)
  const isWall = (e: PointerEvent) => {
    const opens = e.pointerType === 'touch' ? ALBUM : BOOKS
    return isShelf(e) && isSmall() && !(e.target as Element).closest(opens)
  }
  const isBoard = (e: MouseEvent) =>
    isShelf(e) && isOnBoard([e.clientX, e.clientY])

  const press = (e: PointerEvent) => {
    isBeside = isByHand(e) && isBoard(e)
    isFar = isBeside || (isByHand(e) && isWall(e))
  }
  const drop = (e: MouseEvent) => {
    tapped = e.timeStamp
    if (!isFar || !e.detail || e.button) return
    isFar = false
    e.preventDefault()
    e.stopPropagation()
    // Or it would open the book that comes to stand there, or press what is on the board.
    ignoreSecondTap(e)
    if (isBeside) turn()
    else come([e.clientX, e.clientY])
  }
  /** The mouse shows what a click does there, if it does anything of this. */
  const show = (e?: PointerEvent) => {
    host.toggleAttribute('data-small', !!e && isWall(e))
    host.toggleAttribute('data-free', !!e && isFree())
    host.toggleAttribute('data-whiteboard', !!e && isBoard(e))
  }

  const life = new AbortController()
  const on = { capture: true, signal: life.signal }
  host.addEventListener('pointerdown', press, on)
  host.addEventListener('click', drop, on)
  host.addEventListener('pointermove', show, on)
  return {
    /** Whether the reader may still be on the way there. A second tap doesn't stop them. */
    isComing: (e: Event) => e.timeStamp - tapped < WALKED,
    stop() {
      life.abort()
      // The plain shelf may be what is left.
      show()
    },
  }
}
