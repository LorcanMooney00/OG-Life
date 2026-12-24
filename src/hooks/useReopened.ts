import { useEffect, useEffectEvent } from 'react'

/** Coming back after this long is opening it again. */
export const AWAY_MS = 300_000

/** For a page that keeps still while it is looked at, and starts afresh here. */
export function useReopened(onReopen: () => void) {
  const reopen = useEffectEvent(onReopen)
  useEffect(() => {
    let hiddenAt = 0
    const look = () => {
      if (document.hidden) hiddenAt = Date.now()
      else if (Date.now() - hiddenAt > AWAY_MS) reopen()
    }
    document.addEventListener('visibilitychange', look)
    return () => document.removeEventListener('visibilitychange', look)
  }, [])
}
