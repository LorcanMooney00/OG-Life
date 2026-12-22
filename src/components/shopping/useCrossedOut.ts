import { useRef, useState } from 'react'

const REST = 800
const CLOSE = 320

/**
 * Items just ticked on this page, and whether the list is closing over them.
 * The change itself is saved at once. Only the ink stays a moment, so the word
 * is seen being crossed out, and rows never move while several are ticked.
 */
export function useCrossedOut() {
  const [crossed, setCrossed] = useState<ReadonlyMap<string, boolean>>(
    new Map(),
  )
  const timer = useRef(0)
  const cross = (id: string) => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    window.clearTimeout(timer.current)
    setCrossed((now) => new Map(now).set(id, false))
    timer.current = window.setTimeout(() => {
      setCrossed((now) => new Map([...now.keys()].map((key) => [key, true])))
      window.setTimeout(
        () =>
          setCrossed(
            (now) => new Map([...now].filter(([, closing]) => !closing)),
          ),
        CLOSE,
      )
    }, REST)
  }
  return { crossed, cross }
}

/** Which of three hand-drawn boxes an item gets. It keeps it when rows move. */
export const penOf = (id: string) => id.charCodeAt(id.length - 1) % 3
