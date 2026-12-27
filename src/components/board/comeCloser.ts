import { isSamePlace, type Tap } from '../../lib/onePress'
import { dropPress, isByHand } from './dropPress'
import type { Mover } from './mover'

/** The reader has walked up to the board by then, and has seen what is there. */
const WALKED = 700

/**
 * Where the board is too small for a finger to press what it means to, a tap or a click
 * walks up to that spot, and presses nothing. Keys and screen readers press what they are
 * on, however small.
 */
export function comeCloser(view: HTMLElement, mover: Mover) {
  /** Whether the press that goes on now began on a board that small. */
  let isFar = false
  let tapped: (Tap & { timeStamp: number }) | undefined
  const isComing = (e: Event) =>
    !!tapped && e.timeStamp - tapped.timeStamp < WALKED

  function press(e: PointerEvent) {
    const isOnSlip = (e.target as Element).closest('dialog')
    isFar = mover.isSmall && isByHand(e) && !isOnSlip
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
    tapped = e
    mover.come([e.clientX, e.clientY])
  }
  const life = new AbortController()
  const on = { capture: true, signal: life.signal }
  view.addEventListener('pointerdown', press, on)
  view.addEventListener('mousedown', drop, on)
  view.addEventListener('click', drop, on)
  return {
    /** Whether the reader is on the way there. No other tap stops that. */
    isComing,
    stop: () => life.abort(),
  }
}
