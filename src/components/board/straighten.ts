import { glide, isGliding } from './glide'

/** Unmoved for this long it has come to rest, where the browser doesn't say so. If it
 * does, this is only for a finger that caught the board and let go of it again. */
const STILL = 'onscrollend' in globalThis ? 500 : 150
/** Moved less than this, a finger doesn't show yet which way it goes. */
const FIRM = 8
/** Moved less than this, it goes back to where it was. */
const FAR = 60
/** Nobody sees less than this, and browsers round it. */
const NEAR = 2

/** What a finger did: how far the board was moved when it came down, and whether it
 * went across it rather than up or down. */
type Swipe = { from: number; isAcross: boolean }

/**
 * Where the board comes to rest: a swipe across takes it to the next column and never
 * past that, and one up or down leaves it where it was.
 */
export function columnAfter(stops: number[], at: number, swipe?: Swipe) {
  const { from, isAcross } = swipe ?? { from: at, isAcross: false }
  const away = stops.map((stop) => Math.abs(stop - from))
  const was = away.indexOf(Math.min(...away))
  const moved = at - from
  const isTurned = isAcross && Math.abs(moved) > FAR
  return stops[was + (isTurned ? Math.sign(moved) : 0)] ?? stops[was]
}

/**
 * Has a swipe across end on a column. The browser does so in one movement, but only as
 * long as a finger goes across: Chrome would also turn the board with a push up or down.
 * Should it stand between two columns after all, it is put straight on one.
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

  /** Has the browser itself take it all the way to a column. */
  const pull = (on: boolean) => view.toggleAttribute('data-swiped', on)
  const isWriting = () => {
    const field = document.activeElement
    return !!field?.matches('input, textarea') && view.contains(field)
  }
  const isBusy = () =>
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
    if (isDown) return
    pull(false)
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
  function move({ changedTouches: [{ clientX, clientY }] }: TouchEvent) {
    const across = Math.abs(clientX - began.x)
    const down = Math.abs(clientY - began.y)
    if (Math.max(across, down) > FIRM) pull(across > down)
  }
  function lift(e: TouchEvent) {
    move(e)
    isDown = e.touches.length > 0
    if (isDown) return
    swipe = { from: began.from, isAcross: 'swiped' in view.dataset }
    wait()
  }
  const loosen = () => {
    if (!isWriting()) isLoose = true
  }

  view.addEventListener('touchstart', press, on)
  view.addEventListener('touchmove', move, on)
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
