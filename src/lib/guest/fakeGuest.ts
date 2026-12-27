import { vi } from 'vitest'
import type { User } from '@supabase/supabase-js'
import type { CalendarEvent, ShoppingItem } from '../../types'
import { newGoal, tick } from '../goals'
import type { Change } from '../outbox'

// For tests: somebody without an account who has written one of each.

/** Each test has a page of its own: the app keeps one store for each person. */
export async function openPage() {
  vi.resetModules()
  const [guest, held, moving, pages, notes, sync] = await Promise.all([
    import('./guest'),
    import('./held'),
    import('./bringAlong'),
    import('../notes/saving/pages'),
    import('../notes/saving/store'),
    import('../sync'),
  ])
  return { ...guest, ...held, ...moving, ...pages, ...notes, ...sync }
}
type Page = Awaited<ReturnType<typeof openPage>>

export const NOW = new Date('2026-06-10T12:00:00Z')
export const alex = { id: 'alex', email: 'alex@example.com' } as User

export const plan = (creator: string): CalendarEvent => ({
  id: 'dentist',
  title: 'Dentist',
  notes: '',
  eventDate: '2026-06-12',
  eventTime: '09:30',
  assignedTo: creator,
  creator,
  recurrence: 'none',
  recurrenceEndDate: null,
  isAnniversary: false,
  createdAt: NOW.toISOString(),
})
export const milk = (creator: string): ShoppingItem => ({
  id: 'milk',
  name: 'Milk',
  creator,
  quantity: '2',
  purchased: false,
  sortOrder: 1,
  createdAt: NOW.toISOString(),
})

export function writeAll(page: Page, madeAccountAs?: string) {
  const { id } = page.welcomeGuest()
  page.awaitEmail(madeAccountAs)
  const run = {
    ...newGoal({ title: 'Run', creator: id, kind: 'day', start: '2026-06-10' }),
    id: 'run',
  }
  const held = page.outboxFor(id)
  held.push({ kind: 'calendar', prev: [], next: [plan(id)] })
  held.push({
    kind: 'tick',
    prev: [],
    next: [{ id: 'dentist', title: 'Dentist' }],
  })
  held.push({ kind: 'shopping', prev: [], next: [milk(id)] })
  held.push({ kind: 'goals', prev: [], next: [tick(run, '2026-06-10', id)] })
  held.push({
    kind: 'reminders',
    prev: [],
    next: [
      { id: 'vet', title: 'Ring the vet', due: NOW.toISOString(), done: false },
    ],
  })
  const notes = page.notesFor(id)
  notes.write('key', 'Spare key\nWith Mrs Byrne')
  notes.write('old', 'Old list')
  notes.tearOut('old')
  const books = {
    ['og:home:' + id]: '{"paper":"lined","accent":"plum"}',
    ['og:cache:' + id + ':goals']: JSON.stringify({ rows: [run] }),
    ['og:cache:' + id + ':space']: '{"online":false}',
    ['og:cache:' + id + ':drafts']: '{"shopping":"2 bread"}',
  }
  for (const [key, value] of Object.entries(books))
    localStorage.setItem(key, value)
  return id
}

/** What is on its way to the server for Alex, in that order. */
export const waitingIn = (rows: Record<string, string>): Change[] =>
  Object.keys(rows)
    .filter((key) => key.startsWith('og:outbox:alex:'))
    .sort()
    .map((key) => JSON.parse(rows[key]))
