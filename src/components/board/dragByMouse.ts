import { glide } from './glide'
import { columnAfter } from './straighten'

/** What a mouse writes in or chooses from, rather than takes hold of. */
const FIELDS = 'input, textarea, select, [contenteditable], dialog'
/** Any less than this is a click by an unsteady hand. */
const FIRM = 5
/** No glide takes longer than this. */
const GLIDE = 600

/** Moves the board along with a mouse, as a finger does by itself. */
export function dragByMouse(view: HTMLElement, stops: () => number[]) {
  let snap: ReturnType<typeof setTimeout> | undefined
  /** The columns pull at the board, but not while it is held. */
  const pull = (on: boolean) => {
    clearTimeout(snap)
    view.style.scrollSnapType = on ? '' : 'none'
  }

  function press(down: PointerEvent) {
    const inField = (down.target as Element).closest(FIELDS)
    // With Ctrl held, a Mac opens a menu and never says that it was let go of.
    const isPress = down.button === 0 && !down.ctrlKey
    if (down.pointerType !== 'mouse' || !isPress || inField) return
    const over = new AbortController()
    const { signal } = over
    const from = [down.clientX, down.clientY]
    const at = [view.scrollLeft, view.scrollTop]
    const held = () => 'held' in view.dataset

    function move(e: PointerEvent) {
      const [x, y] = [e.clientX - from[0], e.clientY - from[1]]
      if (!held()) {
        if (Math.hypot(x, y) < FIRM) return
        view.dataset.held = ''
        pull(false)
      }
      view.scrollTo(at[0] - x, at[1] - y)
    }
    function letGo() {
      over.abort()
      if (!held()) return
      delete view.dataset.held
      // By where it is now: Safari may only tell later that it has moved.
      const left = columnAfter(stops(), view.scrollLeft)
      glide(view, (behavior) => view.scrollTo({ left, behavior }))
      snap = setTimeout(pull, GLIDE, true)
      // What it was held by is not pressed.
      const drop = (e: Event) => {
        e.preventDefault()
        e.stopPropagation()
      }
      window.addEventListener('click', drop, { capture: true, once: true })
      setTimeout(() => window.removeEventListener('click', drop, true))
    }
    // Or it would pick up the words and links that it is held by.
    for (const type of ['selectstart', 'dragstart'])
      window.addEventListener(type, (e) => e.preventDefault(), { signal })
    window.addEventListener('pointermove', move, { signal })
    for (const type of ['pointerup', 'pointercancel', 'blur'])
      window.addEventListener(type, letGo, { signal })
  }
  view.addEventListener('pointerdown', press)
  return () => {
    clearTimeout(snap)
    view.removeEventListener('pointerdown', press)
  }
}
