import { useLayoutEffect, useMemo } from 'react'
import { useBuilders } from '../../hooks/useBuilders'
import { albumOf, latestOf } from '../../lib/bricks/album'
import { parseYmd } from '../../lib/date'
import type { Goal } from '../../lib/goals'
import { dressAlbum } from '../../scene/library'
import { keptOn } from './useKeepPictures'

/** The pages of the picture album, and the last week on its cover. */
export function useAlbum(goals: Goal[] | undefined, open = true) {
  const { me, stone, stoneOf, today, rows } = useBuilders(goals, open)
  const pages = useMemo(
    () => rows && albumOf(rows, parseYmd(today), stoneOf, keptOn(me.id) ?? []),
    [rows, today, stoneOf, me.id],
  )
  // Before the shelf is drawn, or the album opens.
  useLayoutEffect(() => {
    if (pages) dressAlbum(latestOf(pages))
  }, [pages])
  return { pages: pages ?? [], stone }
}
