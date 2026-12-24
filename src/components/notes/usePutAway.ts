import { useEffect, useEffectEvent } from 'react'

/** Calls this when the app is put away, as a phone may not bring it back. */
export function usePutAway(onPutAway: () => void) {
  const putAway = useEffectEvent(onPutAway)
  useEffect(() => {
    const look = () => {
      if (document.hidden) putAway()
    }
    document.addEventListener('visibilitychange', look)
    return () => document.removeEventListener('visibilitychange', look)
  }, [])
}
