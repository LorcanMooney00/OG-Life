/** What a mouse presses, or writes in, rather than takes hold of. */
const CONTROLS = 'a, button, input, textarea, select, label, [role=checkbox]'

/** Moves the board along with a mouse, as a finger does by itself. */
export function dragByMouse(view: HTMLElement) {
  function hold(down: PointerEvent) {
    const onControl = (down.target as Element).closest(CONTROLS)
    if (down.pointerType !== 'mouse' || down.button !== 0 || onControl) return
    // Or it would select the words that it passes.
    down.preventDefault()
    const from = [view.scrollLeft + down.clientX, view.scrollTop + down.clientY]
    const over = new AbortController()
    const { signal } = over
    view.dataset.held = ''
    const move = (e: PointerEvent) =>
      view.scrollTo(from[0] - e.clientX, from[1] - e.clientY)
    const letGo = () => {
      delete view.dataset.held
      over.abort()
    }
    window.addEventListener('pointermove', move, { signal })
    window.addEventListener('pointerup', letGo, { signal })
    window.addEventListener('blur', letGo, { signal })
  }
  view.addEventListener('pointerdown', hold)
  return () => view.removeEventListener('pointerdown', hold)
}
