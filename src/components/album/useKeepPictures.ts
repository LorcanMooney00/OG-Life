import { useEffect, useEffectEvent, useRef } from 'react'
import { useBuilders } from '../../hooks/useBuilders'
import { toKeep } from '../../lib/bricks/album'
import { keepFromServer } from '../../lib/bricks/keepPictures'
import { keptOn, setKept } from '../../lib/bricks/kept'
import { parseYmd } from '../../lib/date'
import type { Goal } from '../../lib/goals'
import { useSpace } from '../../lib/space'
import { supabase } from '../../lib/supabaseClient'

/**
 * Puts finished pictures in the album for good, so that they stay as they were when
 * an old goal is changed. Once a day is enough, and only while everything that was
 * ticked here has been sent. The album of a guest is worked out from the goals.
 */
export function useKeepPictures(goals: Goal[], fromServer: boolean) {
  const { partners, ready, hasAccount } = useSpace()
  const { me, stoneOf, today, rows } = useBuilders(goals, true)
  const looked = useRef('')
  const isReady = hasAccount && ready && fromServer
  const look = useEffectEvent(async () => {
    if (looked.current === today) return
    looked.current = today
    const kept = keptOn(me.id)
    const day = parseYmd(today)
    const hasMore = !kept || !!toKeep(rows!, day, stoneOf, kept).length
    try {
      const [partner] = partners
      const all = await keepFromServer(supabase!, me, partner, day, hasMore)
      setKept(me.id, all)
    } catch {
      // There is time: until it works, the album is worked out from the goals.
    }
  })
  useEffect(() => {
    if (isReady) void look()
  }, [isReady, today])
}
