import type { SupabaseClient } from '@supabase/supabase-js'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { CalendarEvent, ShoppingItem } from '../types'
import { calendarGrid, mondayOf } from './calendarGrid'
import { addDays, toYmd } from './date'
import {
  dashboardRange,
  monthRange,
  persistCalendarChange,
  persistShoppingChange,
  rowToEvent,
} from './supabaseData'

type Call = { table: string; did: string; body?: unknown; ids?: unknown }

/** Records what would be sent. Every request succeeds. */
function recorder() {
  const calls: Call[] = []
  const from = (table: string) => {
    const start = (did: string) => (body?: unknown) => {
      const call: Call = { table, did, ...(body ? { body } : {}) }
      calls.push(call)
      const reply = Promise.resolve({ error: null })
      const where = (_column: string, ids: unknown) => {
        call.ids = ids
        return reply
      }
      return Object.assign(reply, { eq: where, in: where })
    }
    return {
      insert: start('insert'),
      update: start('update'),
      delete: start('delete'),
    }
  }
  return { calls, client: { from } as unknown as SupabaseClient }
}

const item = (changes: Partial<ShoppingItem> = {}): ShoppingItem => ({
  id: 'i',
  name: 'Milk',
  quantity: '2',
  purchased: false,
  sortOrder: 1,
  createdAt: '',
  ...changes,
})
const event = (changes: Partial<CalendarEvent> = {}): CalendarEvent => ({
  id: 'e',
  title: 'Dinner',
  notes: '',
  eventDate: '2026-12-24',
  eventTime: '19:00',
  recurrence: 'none',
  recurrenceEndDate: null,
  isAnniversary: false,
  createdAt: '',
  ...changes,
})

describe('saving a change', () => {
  it('sends only what this person changed on an item', async () => {
    const { calls, client } = recorder()
    await persistShoppingChange(
      client,
      'me',
      [item()],
      [item({ purchased: true })],
    )
    expect(calls).toEqual([
      {
        table: 'shopping_items',
        did: 'update',
        body: { purchased: true },
        ids: 'i',
      },
    ])
  })

  it('leaves the time of an event alone when only its title changes', async () => {
    const { calls, client } = recorder()
    await persistCalendarChange(
      client,
      'me',
      [event()],
      [event({ title: 'Dinner out' })],
    )
    expect(calls.map((c) => c.body)).toEqual([{ title: 'Dinner out' }])
  })

  it('keeps the date, start and end of an event together', async () => {
    const { calls, client } = recorder()
    await persistCalendarChange(
      client,
      'me',
      [event()],
      [event({ endTime: '21:00' })],
    )
    expect(calls.map((c) => c.body)).toEqual([
      {
        event_date: '2026-12-24',
        event_time: '19:00',
        end_time: '21:00',
        recurrence: 'none',
        recurrence_end_date: null,
        for_week: false,
      },
    ])
  })

  it('says whether something is for a day or for the week', async () => {
    const { calls, client } = recorder()
    const week = event({
      eventDate: '2026-12-21',
      eventTime: null,
      forWeek: true,
    })
    await persistCalendarChange(client, 'me', [], [week])
    await persistCalendarChange(client, 'me', [week], [event()])
    await persistCalendarChange(client, 'me', [], [event()])
    await persistCalendarChange(
      client,
      'me',
      [event()],
      [event({ eventTime: null })],
    )
    expect(
      calls.map((c) => (c.body as { for_week?: boolean }).for_week),
    ).toEqual([true, false, undefined, false])
  })

  it('keeps the place of a to-do in its week when a deletion is undone', async () => {
    const { calls, client } = recorder()
    const createdAt = '2026-12-21T09:00:00.000Z'
    await persistCalendarChange(
      client,
      'me',
      [],
      [event({ eventTime: null, forWeek: true, createdAt })],
    )
    expect(calls[0].body).toMatchObject({ created_at: createdAt })
  })

  it('sends nothing when nothing changed', async () => {
    const { calls, client } = recorder()
    await persistShoppingChange(client, 'me', [item()], [item()])
    await persistCalendarChange(client, 'me', [event()], [event()])
    expect(calls).toEqual([])
  })

  it('splits a very long pasted list, missing nothing', async () => {
    const { calls, client } = recorder()
    const pasted = Array.from({ length: 1100 }, (_, i) => item({ id: 'i' + i }))
    await persistShoppingChange(client, 'me', [], pasted)
    const sent = calls.map((c) => c.body as { id: string }[])
    expect(sent.map((rows) => rows.length)).toEqual([500, 500, 100])
    expect(sent.flat().map((row) => row.id)).toEqual(pasted.map((i) => i.id))
  })

  it('clears a long list in a few requests, missing nobody', async () => {
    const { calls, client } = recorder()
    const bought = Array.from({ length: 406 }, (_, i) => item({ id: 'i' + i }))
    await persistShoppingChange(client, 'me', bought, [])
    expect(calls).toHaveLength(5)
    expect(calls.flatMap((c) => c.ids)).toEqual(bought.map((i) => i.id))
  })
})

describe('reading a plan for the week', () => {
  const row = {
    id: 'e',
    created_by: 'me',
    title: 'Clean the car',
    notes: '',
    event_date: '2026-12-21',
    event_time: null,
    recurrence: 'none' as const,
    recurrence_end_date: null,
    created_at: '',
  }
  it('is for a day unless it says otherwise', () => {
    expect(rowToEvent(row).forWeek).toBe(false)
    expect(rowToEvent({ ...row, for_week: true }).forWeek).toBe(true)
  })
  it('is for a day once it has a time', () =>
    expect(
      rowToEvent({ ...row, for_week: true, event_time: '19:00' }).forWeek,
    ).toBe(false))
  it('is for a day once it is on another than the first of its week', () =>
    expect(
      rowToEvent({ ...row, for_week: true, event_date: '2026-12-24' }).forWeek,
    ).toBe(false))
})

describe('how much of the calendar is loaded', () => {
  afterEach(() => void vi.useRealTimers())
  it('is always enough for the open month, and for three weeks of to-dos', () => {
    vi.useFakeTimers()
    const missing: string[] = []
    for (let i = 0; i < 730; i++) {
      const today = new Date(2026, 0, 1 + i, 9)
      vi.setSystemTime(today)
      const near = dashboardRange()
      const covers = (from: Date, to: Date, { start, end } = near) =>
        start <= toYmd(from) && end >= toYmd(to)
      // Upcoming has those of last week, this one and the next.
      const monday = mondayOf(today)
      if (!covers(addDays(monday, -7), addDays(monday, 13)))
        missing.push(toYmd(today) + ' to-dos')
      for (let j = -2; j <= 10; j++) {
        const year = today.getFullYear()
        const month = today.getMonth() + j
        const { start, end } = calendarGrid(year, month)
        const loaded = monthRange(year, month)
        if (!covers(start, end, loaded))
          missing.push(toYmd(today) + ' month ' + j)
        if (!j && !(near.start <= loaded.start && near.end >= loaded.end))
          missing.push(toYmd(today) + ' this month')
      }
    }
    expect(missing).toEqual([])
  }, 30_000)
})
