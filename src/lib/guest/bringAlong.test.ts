import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { User } from '@supabase/supabase-js'
import {
  alex,
  milk,
  NOW,
  openPage,
  plan,
  waitingIn,
  writeAll,
} from './fakeGuest'
import { fakeStorage } from './fakeStorage'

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

const waiting = () => waitingIn(device.rows)
const traces = (id: string) =>
  Object.entries(device.rows).filter((entry) => entry.join().includes(id))

describe('somebody who makes an account', () => {
  it('has everything in it, in their own name', async () => {
    const page = await openPage()
    // The server has the same address in small letters.
    const id = writeAll(page, 'Alex@Example.com')
    page.arrive(alex)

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
    writeAll(page, alex.email)
    page.arrive(alex)
    expect(JSON.parse(device.rows['og:cache:alex:goals']).rows[0].creator).toBe(
      'alex',
    )
    expect(device.rows['og:cache:alex:space']).toBeUndefined()
    expect(JSON.parse(device.rows['og:home:alex'])).toMatchObject({
      paper: 'lined',
    })
  })
})

describe('somebody with another account', () => {
  it('is told what is here, and nothing is done yet', async () => {
    const page = await openPage()
    const id = writeAll(page)
    const before = { ...device.rows }
    page.arrive(alex)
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

  it('is asked as well when the one who wrote it has made one here', async () => {
    const page = await openPage()
    const id = writeAll(page, alex.email)
    const before = { ...device.rows }
    page.arrive({ id: 'sam', email: 'sam@example.com' } as User)
    expect(device.rows).toEqual(before)
    expect(page.leftHere()).toContain('Spare key')
    // And Alex still has it all, without a question.
    page.arrive(alex)
    expect(waiting()).toHaveLength(6)
    expect(traces(id)).toEqual([])
  })

  it('can bring it along, and their books wait for the server', async () => {
    const page = await openPage()
    const id = writeAll(page)
    device.rows['og:home:alex'] = '{"accent":"clay"}'
    page.bringAlong(alex)
    expect(waiting()).toHaveLength(6)
    expect(device.rows['og:cache:alex:goals']).toBeUndefined()
    // This is nowhere else.
    expect(device.rows['og:cache:alex:drafts']).toBe('{"shopping":"2 bread"}')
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
    page.arrive(alex)
    expect(page.guestHere()).toBeNull()
    expect(traces(id)).toEqual([])
    expect(waiting()).toEqual([])
  })
})

it('keeps here what finds no room, and brings it the next time', async () => {
  const page = await openPage()
  const id = writeAll(page, alex.email)
  for (const book of ['goals', 'drafts'])
    delete device.rows['og:cache:' + id + ':' + book]
  device.fillUp(40)
  page.arrive(alex)
  expect(page.guestHere()).not.toBeNull()
  expect(page.leftHere()).toContain('Dentist')

  device.makeRoom()
  const again = await openPage()
  again.arrive(alex)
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

it('does not forget a page that had found no room', async () => {
  const page = await openPage()
  const { id } = page.welcomeGuest()
  page.awaitEmail(alex.email)
  device.fillUp()
  page.notesFor(id).write('key', 'Spare key')
  page.arrive(alex)
  expect(page.guestHere()).not.toBeNull()

  device.makeRoom()
  page.arrive(alex)
  expect(page.guestHere()).toBeNull()
  expect(page.notesFor('alex').snapshot().notes).toMatchObject([
    { body: 'Spare key' },
  ])
})

it('has nothing to do for somebody who was never a guest', async () => {
  const page = await openPage()
  device.rows['og:home:alex'] = '{}'
  page.arrive(alex)
  page.bringAlong(alex)
  page.forgetGuest()
  expect(device.rows).toEqual({ 'og:home:alex': '{}' })
})
