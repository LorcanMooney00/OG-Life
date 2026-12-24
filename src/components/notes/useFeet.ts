import { lastWritten } from '../../lib/notes/contents'
import { useNotes } from '../../lib/notes/useNotes'
import { useOpenBook } from './useOpenBook'
import { usePlace } from './usePlace'

/** What the feet of the page say in this book. They never move. */
export function useFeet() {
  const { notes, torn } = useNotes()
  const isOpenBook = useOpenBook()
  const { at, id, fresh, leave } = usePlace()
  const isOnPage = id
    ? fresh || [...notes, ...torn].some((page) => page.id === id)
    : isOpenBook && !!lastWritten(notes)
  return {
    /** Out to the contents. From there the way out is the usual one. */
    toContents: at === 'contents' ? undefined : leave,
    add: isOnPage ? 'Add line' : 'Add note',
  }
}
