import { ignoreSecondTap, isSamePlace, type Tap } from '../../lib/onePress'
import { goToBookcase, isOnBookcase } from './bookcase'
import { dropPress, isByHand } from '../../lib/hands/dropPress'
import type { Mover } from './mover'

/** The reader has walked up to the board by then, and has seen what is there. */
const WALKED = 700

/**
 * Where the board is too small for a finger to press what it means to, a tap or a click
 * walks up to that spot, and presses nothing. On the bookcase beside it one goes there, at
 * any size. Keys and screen readers press what they are on, however small.
 */
export function comeCloser(view: HTMLElement, mover: Mover) {
  /** Whether the press that goes on now began on the bookcase, or anywhere that small. */
  let isThere = false
  let isFar = false
  let tapped: (Tap & { timeStamp: number }) | undefined
  const isComing = (e: Event) =>
    !!tapped && e.timeStamp - tapped.timeStamp < WALKED
  /** Whether that is on the board and too small, as a slip on top of it never is. */
  const isSmall = (e: Event) =>
    mover.isSmall && !(e.target as Element).closest('dialog')

  const isBookcase = (e: MouseEvent) =>
    !(e.target as Element).closest('dialog') &&
    isOnBookcase(view, [e.clientX, e.clientY])

  function press(e: PointerEvent) {
    isThere = isByHand(e) && isBookcase(e)
    isFar = isThere || (isByHand(e) && isSmall(e))
    // Many tap twice for this, and that is no press on what has come to stand there.
    if (isComing(e) && isSamePlace(tapped!, e) && isByHand(e)) dropPress()
  }
  function drop(e: MouseEvent) {
    if (!isFar || !e.detail || e.button) return
    e.preventDefault()
    e.stopPropagation()
    // No field gets the pen, and one that has it lets go of it, as ever.
    const { activeElement } = document
    if (e.type === 'mousedown') return (activeElement as HTMLElement)?.blur()
    isFar = false
    if (isThere) {
      // Or it would pick the book that comes to stand there.
      ignoreSecondTap(e)
      return goToBookcase(view)
    }
    tapped = e
    mover.come([e.clientX, e.clientY])
  }
  /** The mouse shows what a click does there. */
  const show = (e: PointerEvent) => {
    view.toggleAttribute('data-small', isSmall(e))
    view.toggleAttribute('data-bookcase', isBookcase(e))
  }

  const life = new AbortController()
  const on = { capture: true, signal: life.signal }
  view.addEventListener('pointermove', show, on)
  view.addEventListener('pointerdown', press, on)
  view.addEventListener('mousedown', drop, on)
  view.addEventListener('click', drop, on)
  return {
    /** Whether the reader is on the way there. No other tap stops that. */
    isComing,
    stop: () => life.abort(),
  }
}
