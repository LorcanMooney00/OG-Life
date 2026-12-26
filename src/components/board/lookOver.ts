import { dropPress, isByHand } from './dropPress'
import type { Mover } from './mover'
import type { Point, Push } from './rest'

/** How far a finger goes before it moves the board, and a mouse in a steadier hand. */
const FIRM = 10
const STEADY = 5
/** As straight as this, up and down or across, it is meant to be quite so, and until
 * it goes this far aside. */
const STRAIGHT = 0.36
const ASIDE = 26
/** Held still for so long, it was put down. */
const PUT = 80
/** What a mouse writes in or chooses from, rather than takes hold of. */
const FIELDS = 'input, textarea, select, [contenteditable]'

const both = (at: (axis: 0 | 1) => number): Point => [at(0), at(1)]

/** Which way a push doesn't go at all: 0 across, 1 up and down. */
const stillOf = (gone: Point) =>
  [0, 1].find((i) => Math.abs(gone[i]) < STRAIGHT * Math.abs(gone[1 - i])) ?? -1

/**
 * Lets the reader look over the wall with a finger or a mouse, in any direction, as
 * far as they like. `letGo` says where it goes from there.
 */
export function lookOver(
  view: HTMLElement,
  mover: Mover,
  letGo: (push: Push) => void,
) {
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
    /** How far the hand has gone, and which way it isn't meant to go. */
    let gone: Point = [0, 0]
    let still = -1
    let isMoved = false
    let speed: Point = [0, 0]
    let at = down.timeStamp
    // One that still glides stops under the hand, and nothing is pressed on it.
    const isCaught = mover.isGliding
    if (isCaught) {
      mover.hold()
      if (isByHand(down)) dropPress()
    }
    let from = mover.at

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
        at = e.timeStamp
        still = stillOf(by)
        mover.hold()
        from = mover.at
        if (isMouse) view.dataset.held = ''
        return
      }
      spot = now
      gone = both((i) => gone[i] + by[i])
      if (still >= 0 && Math.abs(gone[still]) > ASIDE && stillOf(gone) < 0)
        still = -1
      // The page is pulled down instead.
      if (view.closest('[data-pulling]')) return
      const { scale } = mover
      const goes = both((i) => (i === still ? 0 : -by[i] / scale))
      const ms = Math.max(1, e.timeStamp - at)
      at = e.timeStamp
      // Over a few moments, as the very last one is often a standstill.
      const newly = Math.min(1, ms / 40)
      speed = both((i) => speed[i] + (goes[i] / ms - speed[i]) * newly)
      const isPull = !isMouse && mover.at[1] + goes[1] < 0
      mover.drag(isPull ? [goes[0], -mover.at[1]] : goes)
    }
    function end(e: PointerEvent | Event) {
      if (e instanceof PointerEvent && e.pointerId !== down.pointerId) return
      over.abort()
      delete view.dataset.held
      if (!isMoved && !isCaught) return
      const isPut = e.timeStamp - at > PUT || e.type !== 'pointerup'
      letGo({ from, at: mover.at, speed: isPut ? [0, 0] : speed })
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
