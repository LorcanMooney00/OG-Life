import { useEffect, useState } from 'react'

/**
 * The date and the time of day. They stay right while the planner is open, and
 * are at once when it is opened again, perhaps in another week.
 */
export function useNow() {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const look = () => setNow(new Date())
    const id = window.setInterval(look, 60_000)
    document.addEventListener('visibilitychange', look)
    return () => {
      window.clearInterval(id)
      document.removeEventListener('visibilitychange', look)
    }
  }, [])
  return now
}
