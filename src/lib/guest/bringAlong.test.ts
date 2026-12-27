import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { User } from '@supabase/supabase-js'
import type { CalendarEvent, ShoppingItem } from '../../types'
import { newGoal, tick } from '../goals'
import type { Change } from '../outbox'
import { fakeStorage } from './fakeStorage'

// Each test has a page of its own: the app keeps one store for each person.
async function openPage() {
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

const NOW = new Date('2026-06-10T12:00:00Z')
const day = 86_400_000
const account = (daysAgo: number) =>
  ({
    id: 'alex',
    created_at: new Date(NOW.getTime() - daysAgo * day).toISOString(),
  }) as User

const plan = (creator: string): CalendarEvent => ({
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
const milk = (creator: string): ShoppingItem => ({
  id: 'milk',
  name: 'Milk',
  creator,
  quantity: '2',
  purchased: false,
  sortOrder: 1,
  createdAt: NOW.toISOString(),
})

let device: ReturnType<typeof fakeStorage>
beforeEach(() => {
  vi.useFakeTimers({ now: NOW })
  vi.spyOn(console, 'error').mockImplementation(() => {})
  device = fakeStorage()
})
afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

/** Somebody without an account who has written one of each. */
function writeAll(page: Page) {
  const { id } = page.welcomeGuest()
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
  device.rows['og:home:' + id] = '{"paper":"lined","accent":"plum"}'
  device.rows['og:cache:' + id + ':goals'] = JSON.stringify({ rows: [run] })
  device.rows['og:cache:' + id + ':space'] = '{"online":false}'
  return id
}

const waiting = (): Change[] =>
  Object.keys(device.rows)
    .filter((key) => key.startsWith('og:outbox:alex:'))
    .sort()
    .map((key) => JSON.parse(device.rows[key]))
const traces = (id: string) =>
  Object.entries(device.rows).filter((entry) => entry.join().includes(id))

describe('somebody who makes an account', () => {
  it('has everything in it, in their own name', async () => {
    const page = await openPage()
    const id = writeAll(page)
    page.arrive(account(0))

    const changes = waiting()
    expect(changes.map(({ kind }) => kind)).toEqual([
      ...['calendar', 'tick', 'shopping', 'goals', 'reminders', 'note'],
    ])
    expect(changes[0]).toEqual({
      kind: 'calendar',
      prev: [],
      next: [plan('alex')],
    })
    expect(changes[2]).toEqual({
      kind: 'shopping',
      prev: [],
      next: [milk('alex')],
    })
    expect(changes[3]).toMatchObject({
      next: [
        {
          creator: 'alex',
          done: ['2026-06-10'],
          hands: { '2026-06-10': { by: 'alex' } },
        },
      ],
    })
    const { notes, torn } = page.notesFor('alex').snapshot()
    expect(notes).toMatchObject([{ id: 'key', creator: 'alex' }])
    expect(Object.keys(notes[0].signed)).toEqual(['alex'])
    // Thrown away before there was a partner who could find it.
    expect(torn).toEqual([])

    expect(traces(id)).toEqual([])
    expect(page.guestHere()).toBeNull()
  })

  it('finds the books as they were', async () => {
    const page = await openPage()
    writeAll(page)
    page.arrive(account(0))
    expect(JSON.parse(device.rows['og:cache:alex:goals']).rows[0].creator).toBe(
      'alex',
    )
    expect(device.rows['og:cache:alex:space']).toBeUndefined()
    expect(JSON.parse(device.rows['og:home:alex'])).toMatchObject({
      paper: 'lined',
    })
  })

  it('can have made it on another device a little earlier', async () => {
    const page = await openPage()
    writeAll(page)
    vi.setSystemTime(NOW.getTime() + 3 * day)
    page.arrive(account(0.5))
    expect(page.leftHere()).toEqual([])
    expect(waiting()).toHaveLength(6)
  })
})

describe('somebody with an older account', () => {
  it('is told what is here, and nothing is done yet', async () => {
    const page = await openPage()
    const id = writeAll(page)
    const before = { ...device.rows }
    page.arrive(account(30))
    expect(page.leftHere()).toEqual([
      'Dentist',
      'Ring the vet',
      'Run',
      'Milk',
      'Spare key',
    ])
    expect(page.guestHere()!.id).toBe(id)
    expect(device.rows).toEqual(before)
  })

  it('can bring it along, and their books wait for the server', async () => {
    const page = await openPage()
    const id = writeAll(page)
    device.rows['og:home:alex'] = '{"accent":"clay"}'
    page.bringAlong(account(30))
    expect(waiting()).toHaveLength(6)
    expect(device.rows['og:cache:alex:goals']).toBeUndefined()
    expect(JSON.parse(device.rows['og:home:alex'])).toEqual({
      paper: 'lined',
      accent: 'clay',
    })
    expect(traces(id)).toEqual([])
  })

  it('can erase it, which leaves their own things alone', async () => {
    const page = await openPage()
    const id = writeAll(page)
    device.rows['og:outbox:alex:000000000000001a'] =
      '{"kind":"goals","prev":[],"next":[]}'
    page.forgetGuest()
    expect(traces(id)).toEqual([])
    expect(Object.keys(device.rows)).toEqual([
      'og:outbox:alex:000000000000001a',
    ])
    expect(page.leftHere()).toEqual([])
  })

  it('is not asked about nothing', async () => {
    const page = await openPage()
    const { id } = page.welcomeGuest()
    page.arrive(account(30))
    expect(page.guestHere()).toBeNull()
    expect(traces(id)).toEqual([])
    expect(waiting()).toEqual([])
  })
})

it('keeps here what finds no room, and brings it the next time', async () => {
  const page = await openPage()
  writeAll(page)
  delete device.rows['og:cache:' + page.guestHere()!.id + ':goals']
  device.fillUp(40)
  page.arrive(account(0))
  expect(page.guestHere()).not.toBeNull()
  expect(page.leftHere()).toContain('Dentist')

  device.makeRoom()
  const again = await openPage()
  again.arrive(account(0))
  expect(again.guestHere()).toBeNull()
  const kinds = new Set(waiting().map(({ kind }) => kind))
  expect([...kinds].sort()).toEqual([
    'calendar',
    'goals',
    'note',
    'reminders',
    'shopping',
    'tick',
  ])
})

it('has nothing to do for somebody who was never a guest', async () => {
  const page = await openPage()
  device.rows['og:home:alex'] = '{}'
  page.arrive(account(30))
  page.bringAlong(account(30))
  page.forgetGuest()
  expect(device.rows).toEqual({ 'og:home:alex': '{}' })
})
