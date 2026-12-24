import { useState } from 'react'

/**
 * What was found when a page was opened. It holds for as long as that page is
 * open, so that nothing on it changes under the finger.
 */
export function useHeld<T>(page: string, find: () => T): T {
  const [held, setHeld] = useState(() => ({ page, found: find() }))
  if (held.page === page) return held.found
  const found = find()
  setHeld({ page, found })
  return found
}
