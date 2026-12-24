/** A double tap is one press: the second tap is never a new instruction. */
export const ONE_PRESS = 400
/** How far apart the two can be, in pixels. */
const ONE_PLACE = 30

/**
 * For a press that moves what is on the page. The second half of a double tap
 * would land on whatever has come to stand there, and so it is ignored.
 */
export function ignoreSecondTap(first: { clientX: number; clientY: number }) {
  const drop = (e: MouseEvent) => {
    const across = e.clientX - first.clientX
    const down = e.clientY - first.clientY
    // The keyboard presses what has the focus, wherever that is. A tap in
    // another place is a press of its own.
    if (!e.detail || Math.hypot(across, down) > ONE_PLACE) return
    e.preventDefault()
    e.stopPropagation()
  }
  window.addEventListener('click', drop, true)
  setTimeout(() => window.removeEventListener('click', drop, true), ONE_PRESS)
}
