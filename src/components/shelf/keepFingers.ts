/**
 * Knows of every finger that is down on the shelves, and can `keep` them: from then on none
 * of them presses the book that it came down on.
 */
export function keepFingers(host: HTMLElement) {
  const fingers = new Set<number>()
  const count = (e: PointerEvent) => {
    // Nobody told that the ones before have left.
    if (e.isPrimary) fingers.clear()
    if (e.type === 'pointerdown') fingers.add(e.pointerId)
    else fingers.delete(e.pointerId)
  }
  const life = new AbortController()
  const on = { capture: true, signal: life.signal }
  for (const type of ['pointerdown', 'pointerup', 'pointercancel'] as const)
    host.addEventListener(type, count, on)
  return {
    keep() {
      for (const id of fingers)
        try {
          host.setPointerCapture(id)
        } catch {
          // It has left, and nobody told.
          fingers.delete(id)
        }
    },
    stop: () => life.abort(),
  }
}
