import { glide, isGliding } from './glide'

/** Unmoved for this long it has come to rest, where the browser doesn't say so. If it
 * does, this is only for a finger that caught the board and let go of it again. */
const STILL = 'onscrollend' in globalThis ? 500 : 150
/** Moved less than this, it goes back to where it was. */
const FAR = 60
/** Nobody sees less than this, and browsers round it. */
const NEAR = 2

/** What a finger did: how far the board was moved when it came down, and how far it
 * went itself until it was lifted. */
type Swipe = { from: number; across: number; down: number }

/**
 * Where the board comes to rest: a swipe across takes it to the next column and never
 * past that, and one up or down leaves it where it was.
 */
export function columnAfter(stops: number[], at: number, swipe?: Swipe) {
  const { from, across, down } = swipe ?? { from: at, across: 0, down: 0 }
  const away = stops.map((stop) => Math.abs(stop - from))
  const was = away.indexOf(Math.min(...away))
  const moved = at - from
  const isTurned = Math.abs(across) > Math.abs(down) && Math.abs(moved) > FAR
  return stops[was + (isTurned ? Math.sign(moved) : 0)] ?? stops[was]
}

/**
 * Puts the board straight on a column once a swipe is over. The browser would only do so
 * if one is close by, or else it would turn to the next one with every push up or down.
 */
export function straighten(view: HTMLElement, stops: () => number[]) {
  const over = new AbortController()
  const on = { passive: true, signal: over.signal }
  let still: ReturnType<typeof setTimeout> | undefined
  let isDown = false
  let began = { from: 0, x: 0, y: 0 }
  let swipe: Swipe | undefined
  /** Keys and a wheel move it bit by bit, and only the reader knows how far. */
  let isLoose = false

  const isWriting = () => {
    const field = document.activeElement
    return !!field?.matches('input, textarea') && view.contains(field)
  }
  const isBusy = () =>
    isDown ||
    isWriting() ||
    'held' in view.dataset ||
    // On the way to the shelf or back. It is moved once more after that.
    !!view.closest('[data-between]')
  const wait = () => {
    clearTimeout(still)
    still = setTimeout(rest, STILL)
  }
  function rest() {
    clearTimeout(still)
    if (isLoose || isBusy()) return
    if (isGliding()) return wait()
    const left = columnAfter(stops(), view.scrollLeft, swipe)
    swipe = undefined
    if (Math.abs(left - view.scrollLeft) < NEAR) return
    glide(view, (behavior) => view.scrollTo({ left, behavior }))
  }

  function press({ touches }: TouchEvent) {
    isDown = true
    isLoose = false
    swipe = undefined
    const [{ clientX: x, clientY: y }] = touches
    if (touches.length === 1) began = { from: view.scrollLeft, x, y }
  }
  function lift({ touches, changedTouches }: TouchEvent) {
    isDown = touches.length > 0
    if (isDown) return
    const [{ clientX, clientY }] = changedTouches
    const { from, x, y } = began
    swipe = { from, across: clientX - x, down: clientY - y }
    wait()
  }
  const loosen = () => {
    if (!isWriting()) isLoose = true
  }

  view.addEventListener('touchstart', press, on)
  view.addEventListener('touchend', lift, on)
  view.addEventListener('touchcancel', lift, on)
  // That was no swipe, and what is pressed may take the board somewhere else.
  view.addEventListener('click', () => (swipe = undefined), on)
  view.addEventListener('scroll', wait, on)
  view.addEventListener('scrollend', rest, on)
  // What was put off while somebody wrote.
  view.addEventListener('focusout', wait, on)
  view.addEventListener('wheel', loosen, on)
  view.addEventListener('keydown', loosen, on)
  return () => {
    clearTimeout(still)
    over.abort()
  }
}
