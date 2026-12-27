import { useEffect, useEffectEvent, useRef } from 'react'
import { isHeldList } from '../lib/guest/held'
import { useSpace } from '../lib/space'

/**
 * Picks up a partner's changes when they join or leave, when the app returns to
 * the foreground, and every so often while a book is open. What a guest changes
 * in another window is there at once.
 */
export function useKeepFresh(refresh: () => void, every: number) {
  const { partners, ready } = useSpace()
  const reload = useEffectEvent(() => {
    if (!document.hidden) refresh()
  })
  const partnerKey = partners
    .map((p) => p.id)
    .sort()
    .join(',')
  const lastPartners = useRef<string | null>(null)
  useEffect(() => {
    if (!ready || lastPartners.current === partnerKey) return
    if (lastPartners.current !== null) reload()
    lastPartners.current = partnerKey
  }, [partnerKey, ready])
  const lastLook = useRef(0)
  const lookAgain = useEffectEvent((wait = every) => {
    if (document.hidden || Date.now() - lastLook.current < wait) return
    lastLook.current = Date.now()
    reload()
  })
  // One clock for every book, so changing books never puts off the next look.
  useEffect(() => {
    lastLook.current = Date.now()
    const visible = () => lookAgain(0)
    const elsewhere = ({ key, newValue }: StorageEvent) => {
      if (key && newValue !== null && isHeldList(key)) lookAgain(0)
    }
    document.addEventListener('visibilitychange', visible)
    window.addEventListener('storage', elsewhere)
    const timer = window.setInterval(() => lookAgain(), 5_000)
    return () => {
      document.removeEventListener('visibilitychange', visible)
      window.removeEventListener('storage', elsewhere)
      window.clearInterval(timer)
    }
  }, [])
}
