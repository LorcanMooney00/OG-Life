import { useEffect, useState } from 'react'
import { useAwake } from './useAwake'

/** Longer than anyone queues, and short enough to spare the battery at home. */
const IN_SHOP_MS = 15 * 60_000

/**
 * The screen stays on in the shop: from the first thing that is crossed out
 * until a while after the last one. Call what this returns each time.
 */
export function useInShop() {
  const [bought, setBought] = useState(0)
  useAwake(bought > 0)
  useEffect(() => {
    if (!bought) return
    const timer = window.setTimeout(() => setBought(0), IN_SHOP_MS)
    return () => window.clearTimeout(timer)
  }, [bought])
  return () => setBought((count) => count + 1)
}
