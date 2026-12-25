import { useState } from 'react'
import { useReopened } from './useReopened'

/**
 * Whether it is so, or has been since the page was opened. For what must not go
 * away while someone is writing in it, or has just ticked the last thing.
 */
export function useSinceOpening(now: boolean) {
  const [was, setWas] = useState(now)
  if (now && !was) setWas(true)
  useReopened(() => setWas(now))
  return was
}
