import type { Mood } from './areas'

/** So long after the last touch, nothing can move away from under a finger. */
const CALM = 2_500
/** And so long after it, nobody remembers where exactly each line was. */
const LONG = 60_000

/** Knows whether the reader is doing something on the board. */
export function watchHands(view: HTMLElement) {
  let last = -Infinity
  let isDown = false
  const over = new AbortController()
  const on = { capture: true, passive: true, signal: over.signal }
  const touched = (e: Event) => {
    last = performance.now()
    isDown = e.type === 'pointerdown' || (isDown && e.type === 'pointermove')
  }
  for (const type of ['pointerdown', 'pointermove', 'pointerup', 'wheel'])
    window.addEventListener(type, touched, on)
  for (const type of ['pointercancel', 'keydown'])
    window.addEventListener(type, touched, on)
  // All that Safari tells of two fingers on a trackpad.
  const spread = () => void (last = performance.now())
  window.addEventListener('gesturechange', spread, on)
  return {
    mood(): Mood {
      const isWriting =
        view.contains(document.activeElement) &&
        document.activeElement!.matches('input, textarea, select')
      const since = performance.now() - last
      if (isDown || isWriting || since < CALM) return 'busy'
      return since < LONG ? 'calm' : 'opening'
    },
    stop: () => over.abort(),
  }
}
