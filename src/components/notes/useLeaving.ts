import { useEffectEvent, useLayoutEffect } from 'react'

/** Calls this when the page that uses it is left, before the next one is drawn. */
export function useLeaving(leave: () => void) {
  const left = useEffectEvent(leave)
  useLayoutEffect(() => {
    // While the app is being built, React takes every page away once to try it out.
    let isRead = false
    const soon = setTimeout(() => (isRead = true))
    return () => {
      clearTimeout(soon)
      if (isRead) left()
    }
  }, [])
}
