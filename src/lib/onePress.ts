/** A double tap is one press: the second tap is never a new instruction. */
export const ONE_PRESS = 400

/**
 * For a press that moves what is on the page. The second half of a double tap
 * would land on whatever has come to stand there, and so it is ignored.
 */
export function ignoreSecondTap() {
  const drop = (e: MouseEvent) => {
    // The keyboard presses what has the focus, wherever that is.
    if (!e.detail) return
    e.preventDefault()
    e.stopPropagation()
  }
  // Its press as well, or that would take the pen off a page that was just opened.
  for (const half of ['mousedown', 'click'] as const) {
    window.addEventListener(half, drop, true)
    setTimeout(() => window.removeEventListener(half, drop, true), ONE_PRESS)
  }
}
