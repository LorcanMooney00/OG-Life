/** A double tap is one press: the second tap is never a new instruction. */
export const ONE_PRESS = 400
/** How far apart the two can be, in pixels. */
const ONE_PLACE = 30

export interface Tap {
  clientX: number
  clientY: number
}

/** Whether both are on the same thing, as far as a finger can tell. */
export const isSamePlace = (a: Tap, b: Tap) =>
  Math.hypot(b.clientX - a.clientX, b.clientY - a.clientY) <= ONE_PLACE

/**
 * For a press that moves what is on the page. The second half of a double tap
 * would land on whatever has come to stand there, and so it is ignored.
 */
export function ignoreSecondTap(first: Tap) {
  const drop = (e: MouseEvent) => {
    // The keyboard presses what has the focus, wherever that is. A tap in
    // another place is a press of its own.
    if (!e.detail || !isSamePlace(first, e)) return
    e.preventDefault()
    e.stopPropagation()
  }
  // Its press as well, or that would take the pen off a page that was just opened.
  for (const half of ['mousedown', 'click'] as const) {
    window.addEventListener(half, drop, true)
    setTimeout(() => window.removeEventListener(half, drop, true), ONE_PRESS)
  }
}
