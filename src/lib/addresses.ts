import { parseYmd, toYmd } from './date'
import { volumes, type VolumeId } from './notebooks'
import { whichWeek } from './weekPlans'

export const indexOf = (id: VolumeId) =>
  volumes.findIndex((volume) => volume.id === id)

/** What opens from the shelves, or the second page of the Calendar. */
export type Place = VolumeId | 'agenda'
const AGENDA = '/app?screen=calendar&page=agenda'

/** The address of a book, or of one page in it. */
export function addressOf(place: Place, page: Record<string, string> = {}) {
  const url = place === 'agenda' ? AGENDA : volumes[indexOf(place)].url
  const at = new URLSearchParams(page).toString()
  return at ? url + '&' + at : url
}

/** The book that an address opens. Settings has a path of its own. */
export function bookAt(search: string | URLSearchParams) {
  const id = new URLSearchParams(search).get('screen')
  const found = volumes.find((volume) => volume.id === id)
  return !found || found.id === 'settings' ? 'home' : found.id
}

export function placeAt(search: string | URLSearchParams): Place {
  const book = bookAt(search)
  const page = new URLSearchParams(search).get('page')
  return book === 'calendar' && page === 'agenda' ? page : book
}

/** Where to open the to-dos of a week. The agenda starts with those of this one. */
export const todosIn = (date: Date, today: Date) =>
  whichWeek(date, today) === 'this week' ? 'agenda' : 'calendar'

/** The page of a day, opened for what can be done on any day of its week. */
export const todosOn = (date: Date) => ({ date: toYmd(date), view: 'Week' })
export const asksForTodos = (page: URLSearchParams) =>
  page.get('view') === 'Week'

/**
 * Where an address leads now. The Calendar once had a view for each of these, and
 * for a day the week and what is upcoming had books of their own. Alerts, bookmarks
 * and shortcuts still ask for them that way.
 */
export function addressNow(search: string, today = new Date()) {
  const asked = new URLSearchParams(search)
  const screen = asked.get('screen')
  const hasPlans = screen === 'calendar' || screen === 'upcoming'
  const view = hasPlans && asked.get('view')
  const date = asked.get('date') ?? ''
  const known = /^\d{4}-\d{2}-\d{2}$/.test(date)
  if (screen === 'week' || view === 'Week') {
    const day = known ? parseYmd(date) : today
    return addressOf(todosIn(day, today), todosOn(day))
  }
  if (screen === 'upcoming' || view === 'Agenda') {
    // The agenda starts today, and the month has the days before.
    const isPast = known && date < toYmd(today)
    return addressOf(isPast ? 'calendar' : 'agenda', known ? { date } : {})
  }
  // Reminders were in the Notes book once, on pages of their own.
  const list = asked.get('filter') ?? asked.get('view') ?? ''
  if (screen === 'notes' && ['Reminders', 'Done'].includes(list))
    return addressOf('agenda')
  // A page to try the Notes book on, before it was there.
  if (asked.get('entry') === 'practice') return addressOf('notes')
  // The Goals book was the Personal one before.
  if (screen === 'personal') return addressOf('goals', known ? { date } : {})
  return '/app' + search
}
