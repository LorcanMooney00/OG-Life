import { parseYmd, toYmd } from './date'
import { books, type BookId } from './notebooks'
import { whichWeek } from './weekPlans'

export const indexOf = (id: BookId) => books.findIndex((book) => book.id === id)

/** The address of a book, or of one page in it. */
export function addressOf(id: BookId, page: Record<string, string> = {}) {
  const { url } = books[indexOf(id)]
  const at = new URLSearchParams(page).toString()
  return at ? url + '&' + at : url
}

/** The book that an address opens. Settings has a path of its own. */
export function bookAt(search: string | URLSearchParams) {
  const id = new URLSearchParams(search).get('screen')
  const found = books.find((book) => book.id === id)
  return !found || found.id === 'settings' ? 'home' : found.id
}

/**
 * The book to open for the to-dos of a week: Upcoming has them for last week,
 * this one and the next, and Calendar for every week there is.
 */
export const todosIn = (date: Date, today: Date) =>
  whichWeek(date, today) === 'that week' ? 'calendar' : 'upcoming'

/** The page of a day, opened for what can be done on any day of its week. */
export const todosOn = (date: Date) => ({ date: toYmd(date), view: 'Week' })
export const asksForTodos = (page: URLSearchParams) =>
  page.get('view') === 'Week'

/**
 * Where an address leads now. The calendar was once a single book with a view
 * for each of these, and for a day the week had a book of its own. Alerts,
 * bookmarks and shortcuts still ask for them that way.
 */
export function addressNow(search: string, today = new Date()) {
  const asked = new URLSearchParams(search)
  const screen = asked.get('screen')
  const view = screen === 'calendar' && asked.get('view')
  const date = asked.get('date') ?? ''
  const known = /^\d{4}-\d{2}-\d{2}$/.test(date)
  if (screen === 'week' || view === 'Week') {
    const day = known ? parseYmd(date) : today
    return addressOf(todosIn(day, today), todosOn(day))
  }
  if (view === 'Agenda') return addressOf('upcoming', known ? { date } : {})
  // Reminders were in the Notes book once, on pages of their own.
  const list = asked.get('filter') ?? asked.get('view') ?? ''
  if (screen === 'notes' && ['Reminders', 'Done'].includes(list))
    return addressOf('upcoming')
  // A page to try the Notes book on, before it was there.
  if (asked.get('entry') === 'practice') return addressOf('notes')
  // The Goals book was the Personal one before.
  if (screen === 'personal') return addressOf('goals', known ? { date } : {})
  return '/app' + search
}
