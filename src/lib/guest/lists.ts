import type { CalendarEvent } from '../../types'
import type { Source } from '../source'
import { dashboardRange, monthRange } from '../supabaseData'
import { heldFor } from './held'

/** What a server gives for these days: also what began before them and still comes round. */
export const within = (
  events: CalendarEvent[],
  { start, end }: { start: string; end: string },
) =>
  events.filter(({ eventDate, recurrence, recurrenceEndDate: last }) =>
    recurrence === 'none'
      ? eventDate >= start && eventDate <= end
      : eventDate <= end && (!last || last >= start),
  )

/** The lists of a guest, in the way that a server would give them. */
export function listsOf(userId: string): Source {
  const held = heldFor(userId)
  return {
    versions: async () => ({
      calendar: held.version('calendar'),
      shopping: held.version('shopping'),
      goals: held.version('goals'),
      notes: held.version('reminders'),
      ticks: held.version('tick'),
      people: 'nobody',
    }),
    people: async () => ({ partners: [], invites: [], online: false }),
    ticks: async () => held.rows('tick').map(({ id }) => id),
    importTicks: async (ids) =>
      held.push({
        kind: 'tick',
        prev: [],
        next: ids.map((id) => ({ id, title: '' })),
      }),
    dashboard: async () => within(held.rows('calendar'), dashboardRange()),
    month: async (year, month) =>
      within(held.rows('calendar'), monthRange(year, month)),
    shopping: async () =>
      held.rows('shopping').sort((a, b) => a.sortOrder - b.sortOrder),
    goals: async () => held.rows('goals'),
    // The Notes book has its pages itself.
    remindersAndNotes: async () => ({
      reminders: held.rows('reminders'),
      notes: [],
      torn: [],
    }),
  }
}
