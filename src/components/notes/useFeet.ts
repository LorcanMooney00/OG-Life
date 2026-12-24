import { useNotes } from '../../lib/notes/useNotes'
import { useOpenBook } from './useOpenBook'
import { usePlace } from './usePlace'

/** What the feet of the page say in this book. They never move. */
export function useFeet() {
  const { notes } = useNotes()
  const isOpenBook = useOpenBook()
  const { at, leave } = usePlace()
  const isOnPage = at === 'page' || (isOpenBook && notes.length > 0)
  return {
    /** Out to the contents. From there the way out is the usual one. */
    toContents: at === 'contents' ? undefined : leave,
    add: isOnPage ? 'Add line' : 'Add note',
  }
}
