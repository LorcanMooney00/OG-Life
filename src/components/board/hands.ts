import { OPENING_MS } from '../../hooks/useLeftFirst'
import { AWAY_MS } from '../../hooks/useReopened'
import { PHONE, type Mood } from './areas'

/** Which window the board is arranged for. On a phone only the width counts, as the
 * keyboard takes some of the height for a while. */
const windowNow = () => {
  const { clientWidth, clientHeight } = document.documentElement
  return [clientWidth, clientWidth < PHONE || clientHeight].join()
}

/** Knows whether somebody is at the board, or comes to it only now. */
export function watchHands(view: HTMLElement) {
  /** When they came to it, until they do something there. */
  let opened = Date.now()
  /** When they were last there. */
  let last = opened
  let size = windowNow()
  const isLong = () => Date.now() - last > AWAY_MS
  const over = new AbortController()
  const on = { capture: true, passive: true, signal: over.signal }
  const touched = (e: Event) => {
    last = Date.now()
    // A mouse also moves while the newest things are still coming.
    if (e.type !== 'pointermove') opened = 0
  }
  for (const type of ['pointerdown', 'pointermove', 'wheel', 'keydown'])
    window.addEventListener(type, touched, on)
  // All that Safari tells of two fingers on a trackpad.
  window.addEventListener('gesturechange', touched, on)
  const look = () => {
    if (!document.hidden && isLong()) opened = last = Date.now()
  }
  document.addEventListener('visibilitychange', look, on)
  return {
    mood(): Mood {
      const isWriting =
        view.contains(document.activeElement) &&
        document.activeElement!.matches('input, textarea, select')
      if (isWriting) return 'busy'
      // In another window nothing is where it was anyway.
      const now = windowNow()
      if (now !== size) [size, opened] = [now, Date.now()]
      return isLong() || Date.now() - opened < OPENING_MS ? 'opening' : 'busy'
    },
    stop: () => over.abort(),
  }
}
