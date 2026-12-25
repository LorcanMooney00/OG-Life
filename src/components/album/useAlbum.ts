import { useLayoutEffect, useMemo } from 'react'
import { useBuilders } from '../../hooks/useBuilders'
import { albumOf, latestOf } from '../../lib/bricks/album'
import { useKept } from '../../lib/bricks/kept'
import { parseYmd } from '../../lib/date'
import type { Goal } from '../../lib/goals'
import { dressAlbum } from '../../scene/library'

/** The pages of the picture album, and the last week on its cover. */
export function useAlbum(goals: Goal[] | undefined, open = true) {
  const { me, stone, stoneOf, today, rows } = useBuilders(goals, open)
  const kept = useKept(me.id)
  const pages = useMemo(
    () => rows && albumOf(rows, parseYmd(today), stoneOf, kept ?? []),
    [rows, today, stoneOf, kept],
  )
  // Before the shelf is drawn, or the album opens.
  useLayoutEffect(() => {
    if (pages) dressAlbum(latestOf(pages))
  }, [pages])
  return { pages: pages ?? [], stone }
}
