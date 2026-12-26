import { dropPress, isByHand } from './dropPress'
import type { Mover } from './mover'
import { between, both, type Point } from './rest'

/** How far a finger goes before it moves the board, and a mouse in a steadier hand. */
const FIRM = 10
const STEADY = 5
/** As straight as this, up and down or across, it is meant to be quite so. That is over
 * as soon as it goes so far aside, of which it forgets most again on so much of its way:
 * a hand that turns is free at once, and one that is only a little crooked never is. */
const STRAIGHT = 0.36
const ASIDE = 20
const FORGETS = 55
/** Held still for so long, it was put down. */
const PUT = 80
/** Its speed is that of so many milliseconds. */
const MOMENTS = 40
/** Less than one picture says little about it. */
const PICTURE = 16
/** What a mouse writes in or chooses from, rather than takes hold of. */
const FIELDS =
  'input:not([type="checkbox"]), textarea, select, [contenteditable]'

/** Which way a push doesn't go at all: 0 across, 1 up and down. */
const stillOf = (gone: Point) =>
  [0, 1].find((i) => Math.abs(gone[i]) < STRAIGHT * Math.abs(gone[1 - i])) ?? -1

const faster = (a: number, b: number) => (Math.abs(a) > Math.abs(b) ? a : b)

/**
 * Lets the reader look over the wall with a finger or a mouse, in any direction, as
 * far as they like. It stays wherever they leave it.
 */
export function lookOver(view: HTMLElement, mover: Mover) {
  function press(down: PointerEvent) {
    const target = down.target as Element
    const isMouse = down.pointerType === 'mouse'
    const isOther = down.button !== 0 || down.ctrlKey || !down.isPrimary
    if (
      isOther ||
      target.closest('dialog') ||
      (isMouse && target.closest(FIELDS))
    )
      return
    const over = new AbortController()
    const { signal } = over
    const spotOf = (e: PointerEvent): Point => [e.clientX, e.clientY]
    let spot = spotOf(down)
    /** From its very top a finger pulls the page down, which refreshes it. */
    const isPull = !isMouse && view.scrollTop < 1
    /** Which way the hand isn't meant to go, and how far it went there lately. */
    let still = -1
    let aside = 0
    let isMoved = false
    let speed: Point = [0, 0]
    /** The same one step before. In an app Android runs ahead of the finger, and the
     * last step is a standstill, until that has come after. */
    let before = speed
    let at = down.timeStamp
    let since = at
    // One that still glides stops under the hand, and nothing is pressed on it.
    const isCaught = mover.isGliding
    if (isCaught) {
      mover.hold()
      if (isByHand(down)) dropPress()
    }

    function move(e: PointerEvent) {
      if (e.pointerId !== down.pointerId) return
      if (!e.buttons) return end(e)
      const now = spotOf(e)
      const by = both((i) => now[i] - spot[i])
      if (!isMoved) {
        if (Math.hypot(...by) < (isMouse ? STEADY : FIRM)) return
        isMoved = true
        // From here on, or it would jump that far.
        spot = now
        at = since = e.timeStamp
        still = stillOf(by)
        mover.hold()
        if (isMouse) view.dataset.held = ''
        return
      }
      spot = now
      if (still >= 0) {
        aside *= Math.exp(-Math.abs(by[1 - still]) / FORGETS)
        aside += by[still]
        if (Math.abs(aside) > ASIDE) still = -1
      }
      // The page is pulled down instead.
      if (view.closest('[data-pulling]')) return
      const { scale } = mover
      const goes = both((i) => (i === still ? 0 : -by[i] / scale))
      const ms = Math.max(1, e.timeStamp - at)
      at = e.timeStamp
      // A hard swipe is over sooner than that, and isn't any slower for it.
      const newly = ms / between(at - since, Math.max(ms, PICTURE), MOMENTS)
      before = speed
      speed = both((i) => speed[i] + (goes[i] / ms - speed[i]) * newly)
      const isOver = isPull && mover.at[1] + goes[1] < 0
      mover.drag(isOver ? [goes[0], -mover.at[1]] : goes)
    }
    function end(e: PointerEvent | Event) {
      if (e instanceof PointerEvent && e.pointerId !== down.pointerId) return
      over.abort()
      delete view.dataset.held
      if (!isMoved && !isCaught) return
      const isPut = e.timeStamp - at > PUT || e.type !== 'pointerup'
      mover.letGo(isPut ? [0, 0] : both((i) => faster(speed[i], before[i])))
      if (!isMoved) return
      // What it was held by is not pressed.
      const drop = (e: UIEvent) => {
        if (!e.detail) return
        e.preventDefault()
        e.stopPropagation()
      }
      window.addEventListener('click', drop, { capture: true, once: true })
      setTimeout(() => window.removeEventListener('click', drop, true), 50)
    }
    window.addEventListener('pointermove', move, { signal })
    for (const type of ['pointerup', 'pointercancel', 'blur'])
      window.addEventListener(type, end, { signal })
    // Or a mouse would pick up the words and links that the board is held by.
    if (isMouse)
      for (const type of ['selectstart', 'dragstart'])
        window.addEventListener(type, (e) => e.preventDefault(), { signal })
    // Or Android takes it for a scroll of its own, and loses the next tap. Two fingers
    // make the page larger, and the first of them lets go of the board.
    const touch = (e: TouchEvent) => {
      if (e.touches.length > 1) end(e)
      else if (isMoved) e.preventDefault()
    }
    view.addEventListener('touchmove', touch, { signal, passive: false })
  }
  view.addEventListener('pointerdown', press)
  return () => view.removeEventListener('pointerdown', press)
}
