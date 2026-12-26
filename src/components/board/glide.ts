import { animateBooks } from '../../lib/bookAnimation'
import { dropPress, isByHand } from './dropPress'

/** Unmoved for this long, the board has arrived. Not every Safari says so. */
const STILL = 500

/** Ends the glide that there is. There is only one board. */
let end: (() => void) | undefined
/** Whether the board moves by itself, or did a moment ago. */
export const isGliding = () => !!end

/**
 * Moves the board gently. What is pressed on the way would be whatever happens to
 * pass under the finger, so a press only makes it arrive at once.
 */
export function glide(
  board: HTMLElement,
  go: (behavior: ScrollBehavior) => void,
) {
  end?.()
  if (!animateBooks()) return go('instant')
  const over = new AbortController()
  const { signal } = over
  let still: ReturnType<typeof setTimeout> | undefined
  const stop = (end = () => {
    clearTimeout(still)
    over.abort()
    end = undefined
  })
  const wait = () => {
    clearTimeout(still)
    still = setTimeout(stop, STILL)
  }
  function press(e: PointerEvent) {
    stop()
    const { scrollLeft, scrollTop } = board
    go('instant')
    const isThere =
      Math.abs(board.scrollLeft - scrollLeft) < 2 &&
      Math.abs(board.scrollTop - scrollTop) < 2
    if (!isThere && isByHand(e)) dropPress()
    // Chrome still adds what it had moved by in the meantime.
    const again = () => {
      if (!end) go('instant')
    }
    requestAnimationFrame(() => requestAnimationFrame(again))
  }
  board.addEventListener('pointerdown', press, { capture: true, signal })
  board.addEventListener('scroll', wait, { signal })
  // Now the reader moves it.
  for (const type of ['wheel', 'keydown'])
    window.addEventListener(type, stop, { capture: true, passive: true, signal })
  wait()
  go('smooth')
}
