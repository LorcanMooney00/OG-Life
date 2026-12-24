import { useEffect } from 'react'
import { notesFor } from '../../lib/notes/store'
import { useSpace } from '../../lib/space'

/**
 * A stand-in, until usePlannerData hands over the pages and what was torn out. Then
 * this file goes, with its one call in OgLifeApp.
 */
export function useFeed() {
  const { me, entries, ready } = useSpace()
  useEffect(() => {
    if (!ready) return
    const pages = entries.filter((entry) => !entry.due_at)
    notesFor(me.id).receive(pages, [])
  }, [me.id, entries, ready])
}
