import { useEffect, useEffectEvent, useRef } from 'react'
import { flushSync } from 'react-dom'

/** How long the page is left alone before anything on it moves. */
export const CALM = 3_000

const touches = [
  'touchstart',
  'touchmove',
  'touchend',
  'touchcancel',
  'pointerdown',
  'pointermove',
  'pointerup',
  'keydown',
  'wheel',
  'scroll',
]

/**
 * Calls back once nobody has touched the page for a moment, so that no row moves
 * under a thumb. It goes on doing so for as long as it is wanted.
 */
export function useWhenCalm(
  wanted: boolean,
  then: () => void,
  /** Not before it was wanted for this long, however quiet the page is. */
  least = 0,
) {
  const calm = useEffectEvent(then)
  const last = useRef<{ touch: number; held?: Element }>({ touch: -CALM })
  useEffect(() => {
    const touched = (e: Event) => {
      last.current.touch = performance.now()
      if ('touches' in e)
        last.current.held = (e as TouchEvent).touches[0]?.target as Element
    }
    const always = { capture: true, passive: true }
    for (const kind of touches) document.addEventListener(kind, touched, always)
    return () => {
      for (const kind of touches)
        document.removeEventListener(kind, touched, always)
    }
  }, [])
  useEffect(() => {
    if (!wanted) return
    const from = performance.now() + least
    const look = () => {
      const { touch, held } = last.current
      // If it goes from under a finger, nobody hears that finger being lifted.
      const isHeld = held?.isConnected
      const rest = Math.max(from, touch + CALM) - performance.now()
      const isCalm = !isHeld && rest <= 0
      timer = window.setTimeout(look, isHeld || isCalm ? CALM : rest)
      // Drawn at once, while useKeepPlace still knows where everything was.
      if (isCalm) flushSync(() => calm())
    }
    let timer = window.setTimeout(look)
    return () => window.clearTimeout(timer)
  }, [wanted, least])
}
