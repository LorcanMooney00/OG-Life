import { useEffect, useEffectEvent, useRef } from 'react'
import { useBuilders } from '../../hooks/useBuilders'
import { toKeep, type Kept } from '../../lib/bricks/album'
import { keepPictures } from '../../lib/bricks/keepPictures'
import { parseYmd } from '../../lib/date'
import { readCache, writeCache } from '../../lib/deviceCache'
import type { Goal } from '../../lib/goals'
import { useSpace } from '../../lib/space'
import { supabase } from '../../lib/supabaseClient'

/** The pictures that were put in for good, as far as this device knows. */
export const keptOn = (userId: string) => readCache<Kept[]>(userId, 'album')

/**
 * Puts finished pictures in the album for good, so that they stay as they were when
 * an old goal is changed. Only from goals that are as the server has them, or ticks
 * that were made on the other phone could be missing.
 */
export function useKeepPictures(goals: Goal[], fromServer: boolean) {
  const { ready } = useSpace()
  const { me, stoneOf, today, rows } = useBuilders(goals, true)
  const looked = useRef('')
  const isReady = ready && fromServer
  const look = useEffectEvent(async () => {
    if (looked.current === today) return
    looked.current = today
    const kept = keptOn(me.id)
    const day = parseYmd(today)
    if (kept && !toKeep(rows!, day, stoneOf, kept).length) return
    try {
      const all = await keepPictures(supabase!, me.id, rows!, day, stoneOf)
      writeCache(me.id, 'album', all)
    } catch {
      // There is time: until it works, the album is worked out from the goals.
    }
  })
  useEffect(() => {
    if (isReady) void look()
  }, [isReady, today])
}
