/** A click may come this long after the finger is lifted. */
const LATE = 400

/**
 * Whatever a hand is pressing right now does nothing. The next press counts again,
 * and so does any click by keyboard or screen reader.
 */
export function dropPress() {
  const over = new AbortController()
  const on = { capture: true, signal: over.signal }
  const end = () => over.abort()
  const drop = (e: UIEvent) => {
    // Only the clicks of a hand are counted.
    if (!e.detail) return
    e.preventDefault()
    e.stopPropagation()
  }
  // With the first of these, the pen would already go to a line to write on.
  window.addEventListener('mousedown', drop, on)
  window.addEventListener('click', drop, on)
  window.addEventListener('pointerup', () => setTimeout(end, LATE), on)
  window.addEventListener('pointercancel', end, on)
  window.addEventListener('pointerdown', end, on)
}

type Press = Pick<PointerEvent, 'pointerType' | 'width' | 'pressure'>

/**
 * Whether a hand did it. A screen reader presses with a mouse without pressure, or a
 * finger of no size and no pressure; phones leave out one of the two for a real one.
 */
export const isByHand = ({ pointerType, width, pressure }: Press) =>
  pressure > 0 || (pointerType !== 'mouse' && width > 0)
