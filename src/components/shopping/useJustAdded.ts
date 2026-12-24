import { useEffect, useEffectEvent, useState } from 'react'
import { toGet } from '../../lib/shopping/list'
import type { ShoppingItem } from '../../types'
import type { Crossed } from './useCrossedOut'

/** The newest list can arrive a moment after the page has opened. */
const OPENING_MS = 3_000
/** Coming back after this long is opening it again. */
const AWAY_MS = 300_000

const listed = (items: ShoppingItem[], crossed?: Crossed) =>
  new Set(toGet(items, crossed).map(({ id }) => id))

/**
 * Tells what the other person writes on the list while this page is open from
 * what was on it already. Nothing is new on the first look, nor what was written
 * or circled here.
 */
export function useJustAdded(
  items: ShoppingItem[],
  /** They were just read from the server, so what is new was not done here. */
  fromServer: boolean,
  crossed: Crossed,
) {
  // All that needs no "just added". Null until the page has settled.
  const [seen, setSeen] = useState<ReadonlySet<string> | null>(null)
  const [was, setWas] = useState(items)
  if (was !== items) {
    setWas(items)
    if (seen && !fromServer) {
      const before = listed(was)
      const added = [...listed(items)].filter((id) => !before.has(id))
      if (added.length) setSeen(new Set([...seen, ...added]))
    }
  }
  const opening = !seen
  const settle = useEffectEvent(() => setSeen(listed(items, crossed)))
  useEffect(() => {
    if (!opening) return
    const timer = window.setTimeout(settle, OPENING_MS)
    return () => window.clearTimeout(timer)
  }, [opening])
  useEffect(() => {
    let hiddenAt = Date.now()
    const look = () => {
      if (document.hidden) hiddenAt = Date.now()
      else if (Date.now() - hiddenAt > AWAY_MS) setSeen(null)
    }
    document.addEventListener('visibilitychange', look)
    return () => document.removeEventListener('visibilitychange', look)
  }, [])
  return seen
}
