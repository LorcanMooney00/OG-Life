import { useEffect, useEffectEvent, useLayoutEffect, useRef } from 'react'

/** Calls this when the page that uses it is left, before the next one is drawn. */
export function useLeaving(leave: () => void) {
  const left = useEffectEvent(leave)
  const isRead = useRef(false)
  useLayoutEffect(
    () => () => {
      if (isRead.current) left()
    },
    [],
  )
  // While the app is being built, React takes most pages away once to try them out.
  // It does so right after this, before any timer.
  useEffect(() => {
    const soon = setTimeout(() => (isRead.current = true))
    return () => clearTimeout(soon)
  }, [])
}
