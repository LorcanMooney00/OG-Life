import { Drag } from './drag'
import { dropPress, isByHand } from './dropPress'
import { byFingers, FIRM } from './fingers'
import type { Mover } from './mover'
import { onSlip, type IsElsewhere } from './onSlip'
import type { Point } from './rest'

/** How far a mouse goes before it moves anything: it is in a steadier hand. */
const STEADY = 5

/** What there is to know of a press besides. */
type Ways = {
  isElsewhere?: IsElsewhere
  /** Whether one finger or the mouse has something else to do there. */
  leaves?: (down: PointerEvent) => boolean
  /** Whether it means something on the way, and not to stop that. */
  goesOn?: (down: PointerEvent) => boolean
  /** Whether a finger could pull the page down from there. */
  canPull?: () => boolean
  /** Told of one that may move it, for as long as it is there. */
  begins?: (down: PointerEvent, signal: AbortSignal) => void
  /** Told once that one moves it. */
  moves?: (down: PointerEvent) => void
  /** Told when several fingers have it from now on. */
  takes?: () => void
}

/**
 * Lets the reader move something in any direction with a finger or a mouse, as far as they
 * like, and with two fingers have it as large or small as they like. It stays however they
 * leave it.
 */
export function byHands(
  view: HTMLElement,
  mover: Pick<
    Mover,
    'hold' | 'drag' | 'pinch' | 'letGo' | 'at' | 'scale' | 'isGliding'
  >,
  {
    isElsewhere = onSlip,
    leaves = () => false,
    goesOn = () => false,
    canPull = () => false,
    begins,
    moves,
    takes,
  }: Ways = {},
) {
  /** The finger or the mouse that has it. It is either let go of, or others `take` it from
   * there. */
  let one: { letGo: () => void; take: () => void } | undefined
  const several = byFingers(
    view,
    mover,
    () => {
      one?.take()
      takes?.()
    },
    isElsewhere,
  )

  function press(down: PointerEvent) {
    const isMouse = down.pointerType === 'mouse'
    const isOther = down.button !== 0 || down.ctrlKey || !down.isPrimary
    const isTaken = isMouse && several.have()
    if (isOther || isTaken || isElsewhere(down.target as Element)) return
    if (leaves(down)) return
    // Nobody told that the one before has left.
    one?.letGo()
    const over = new AbortController()
    const { signal } = over
    const spotOf = (e: PointerEvent): Point => [e.clientX, e.clientY]
    const drag = new Drag(view, mover, spotOf(down), {
      from: down.timeStamp,
      firm: isMouse ? STEADY : FIRM,
      isPull: !isMouse && canPull(),
    })
    // One that still glides stops under the hand, and nothing is pressed on it.
    const { isGliding } = mover
    if (isGliding && isByHand(down)) dropPress()
    const isCaught = isGliding && !goesOn(down)
    if (isCaught) mover.hold()
    begins?.(down, signal)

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
      const was = drag.isMoved
      drag.move([spotOf(e)], e.timeStamp)
      if (was || !drag.isMoved) return
      if (isMouse) view.dataset.held = ''
      moves?.(down)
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
    // Or a mouse would pick up the words and links that it is held by.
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
    one?.take()
  }
}
