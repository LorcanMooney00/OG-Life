import {
  useEffect,
  useRef,
  type MouseEvent,
  type PointerEvent,
  type RefObject,
} from 'react'
import { row as slots } from '../../lib/notebooks'
import { ONE_PRESS } from '../../lib/onePress'

/** Nobody can aim at a book before they have seen the shelf. */
const SEEN = 200

/**
 * The tab at the foot of the page under a finger: a tap opens the shelf, and so does
 * holding it or going up from it. Then the same finger goes along the books, and picks the
 * one that it is on when it leaves.
 */
export function useHold({
  shelf,
  row,
  sinceOpened,
  sinceClosed,
  reveal,
  lift,
  choose,
}: {
  shelf: RefObject<HTMLDialogElement | null>
  /** The books on it, in the order of the row. */
  row: RefObject<HTMLDivElement | null>
  /** How long ago the shelf was opened, and how long ago its own tab closed it. */
  sinceOpened: () => number
  sinceClosed: () => number
  reveal: () => void
  /** Brings a book out of the row, or none with -1. */
  lift: (index: number) => void
  choose: (url: string) => void
}) {
  const dragging = useRef(false)
  const hold = useRef<number | undefined>(undefined)
  const pressedAt = useRef(0)
  useEffect(() => () => clearTimeout(hold.current), [])
  function start(e: PointerEvent<HTMLButtonElement>) {
    if (!e.isPrimary || e.button !== 0) return
    clearTimeout(hold.current)
    // The second tap on Close lands here once the shelf has gone.
    dragging.current = sinceClosed() < ONE_PRESS
    if (dragging.current) return
    e.currentTarget.setPointerCapture(e.pointerId)
    pressedAt.current = e.clientY
    hold.current = window.setTimeout(pullOut, 240)
  }
  function pullOut() {
    dragging.current = true
    reveal()
  }
  function move(e: PointerEvent<HTMLButtonElement>) {
    if (!e.isPrimary || !e.buttons) return
    if (dragging.current) {
      if (shelf.current?.open) lift(target(e))
    } else if (pressedAt.current - e.clientY > 12) pullOut()
  }
  // The spines are unequal widths, and a finger can stay below the titles while it goes
  // along the shelf. On the way from the board they only pass under it, so it is on the one
  // that comes to stand there.
  function target(e: PointerEvent<HTMLButtonElement>) {
    // The shelf's own tab, as the one that was pressed goes away with the board.
    const tab = shelf.current?.querySelector(':scope > .hold-notch')
    if (
      !row.current ||
      !tab ||
      e.clientY > tab.getBoundingClientRect().top - 16
    )
      return -1
    const { children, offsetLeft } = row.current
    return Array.from(children).findIndex((slot) => {
      const spot = slot as HTMLElement
      const left = offsetLeft + spot.offsetLeft
      return e.clientX >= left && e.clientX < left + spot.offsetWidth
    })
  }
  function finish(e: PointerEvent<HTMLButtonElement>) {
    if (!e.isPrimary) return
    clearTimeout(hold.current)
    if (dragging.current && shelf.current?.open && sinceOpened() > SEEN) {
      const index = target(e)
      if (index >= 0) choose(slots[index].url)
    }
  }
  return {
    /** Whether the finger that opened the shelf goes along the books already. */
    isPicking: () => dragging.current,
    /** Once the shelf is there, holding on opens nothing more. */
    forget: () => clearTimeout(hold.current),
    /** What the tab listens to. */
    on: {
      onPointerDown: start,
      onPointerMove: move,
      onPointerUp: finish,
      onPointerCancel() {
        clearTimeout(hold.current)
        dragging.current = false
        // The thumb may still move, with another finger that is on the board.
        pressedAt.current = -Infinity
      },
      onContextMenu: (e: MouseEvent) => e.preventDefault(),
      onClick(e: MouseEvent) {
        if (!dragging.current || e.detail === 0) reveal()
        dragging.current = false
      },
    },
  }
}
