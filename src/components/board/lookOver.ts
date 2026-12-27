import { comeCloser } from './comeCloser'
import { Drag } from '../../lib/hands/drag'
import { dropPress, isByHand } from '../../lib/hands/dropPress'
import { byFingers, FIRM, isAtSide } from '../../lib/hands/fingers'
import type { Mover } from './mover'
import type { Point } from '../../lib/hands/rest'
import { restOnNone } from './restingThumb'

/** How far a mouse goes before it moves the board: it is in a steadier hand. */
const STEADY = 5
/** What a mouse writes in or chooses from, rather than takes hold of. */
const FIELDS =
  'input:not([type="checkbox"]), textarea, select, [contenteditable]'

/**
 * Lets the reader look over the wall with a finger or a mouse, in any direction, as far
 * as they like, and with two fingers from as near or as far as they like. It stays
 * however they leave it.
 */
export function lookOver(view: HTMLElement, mover: Mover) {
  /** The finger or the mouse that has the board. It is either let go of, or others `take`
   * it from there. */
  let one: { letGo: () => void; take: () => void } | undefined
  const several = byFingers(view, mover, () => one?.take())
  const closer = comeCloser(view, mover)

  function press(down: PointerEvent) {
    const target = down.target as Element
    const isMouse = down.pointerType === 'mouse'
    const isOther = down.button !== 0 || down.ctrlKey || !down.isPrimary
    // Nobody writes on a board that is as small as that.
    const isWriting = isMouse && !mover.isSmall && target.closest(FIELDS)
    const isTaken = isMouse && several.have()
    if (isOther || isWriting || isTaken || target.closest('dialog')) return
    // Nobody told that the one before has left.
    one?.letGo()
    const over = new AbortController()
    const { signal } = over
    const spotOf = (e: PointerEvent): Point => [e.clientX, e.clientY]
    const drag = new Drag(view, mover, spotOf(down), {
      from: down.timeStamp,
      firm: isMouse ? STEADY : FIRM,
      isPull: !isMouse && mover.isAtTop,
    })
    // One that still glides stops under the hand, and nothing is pressed on it.
    const { isGliding } = mover
    if (isGliding && isByHand(down)) dropPress()
    const isCaught = isGliding && !closer.isComing(down)
    if (isCaught) mover.hold()
    // At the side it may be a thumb that only holds the phone.
    const line = target.closest<HTMLElement>(FIELDS)
    if (line && !isMouse && isAtSide(spotOf(down))) restOnNone(line, signal)

    const take = () => {
      one = undefined
      over.abort()
      delete view.dataset.held
    }
    const leave = (at: number, isPut: boolean) => {
      take()
      if (drag.isMoved || isCaught) drag.leave(at, isPut)
    }
    function move(e: PointerEvent) {
      if (e.pointerId !== down.pointerId) return
      if (!e.buttons) return end(e)
      // Two fingers have it, on a phone that tells of its touches first.
      if (several.have()) return take()
      drag.move([spotOf(e)], e.timeStamp)
      if (isMouse && drag.isMoved) view.dataset.held ??= ''
    }
    function end(e: PointerEvent | Event) {
      if (e instanceof PointerEvent && e.pointerId !== down.pointerId) return
      leave(e.timeStamp, e.type !== 'pointerup')
      if (!drag.isMoved) return
      // What it was held by is not pressed.
      const drop = (e: UIEvent) => {
        if (!e.detail) return
        e.preventDefault()
        e.stopPropagation()
      }
      window.addEventListener('click', drop, { capture: true, once: true })
      setTimeout(() => window.removeEventListener('click', drop, true), 50)
    }
    one = { letGo: () => leave(0, true), take }
    window.addEventListener('pointermove', move, { signal })
    for (const type of ['pointerup', 'pointercancel', 'blur'])
      window.addEventListener(type, end, { signal })
    // Or a mouse would pick up the words and links that the board is held by.
    if (isMouse)
      for (const type of ['selectstart', 'dragstart'])
        window.addEventListener(type, (e) => e.preventDefault(), { signal })
    // Or Android takes it for a scroll of its own, and loses the next tap.
    const touch = (e: TouchEvent) => {
      if (drag.isMoved && e.cancelable) e.preventDefault()
    }
    view.addEventListener('touchmove', touch, { signal, passive: false })
  }
  view.addEventListener('pointerdown', press)
  return () => {
    view.removeEventListener('pointerdown', press)
    several.stop()
    closer.stop()
    one?.take()
  }
}
