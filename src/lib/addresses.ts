import { books, type BookId } from './notebooks'

export const indexOf = (id: BookId) => books.findIndex((book) => book.id === id)

/** The address of a book, or of one page in it. */
export function addressOf(id: BookId, page: Record<string, string> = {}) {
  const { url } = books[indexOf(id)]
  const at = new URLSearchParams(page).toString()
  return at ? url + '&' + at : url
}

/**
 * The calendar was once a single book with a view for each of these. Alerts,
 * bookmarks and shortcuts from then still ask for them by name.
 */
const views: Record<string, BookId> = { Week: 'week', Agenda: 'upcoming' }

/** The book that an address opens. Settings has a path of its own. */
export function bookAt(search: string | URLSearchParams) {
  const asked = new URLSearchParams(search)
  const screen = asked.get('screen')
  const view = views[asked.get('view') ?? '']
  // The Goals book was the Personal one before.
  if (screen === 'personal') return 'goals'
  const id = screen === 'calendar' && view ? view : screen
  const found = books.find((book) => book.id === id)
  return !found || found.id === 'settings' ? 'home' : found.id
}
