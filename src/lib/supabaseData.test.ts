import type { SupabaseClient } from '@supabase/supabase-js'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { CalendarEvent } from '../types'
import { calendarGrid, mondayOf } from './calendarGrid'
import { addDays, toYmd } from './date'
import {
  dashboardRange,
  monthRange,
  persistCalendarChange,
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
    await persistCalendarChange(client, 'me', [event()], [event()])
    expect(calls).toEqual([])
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
      // What last week ended without can be opened, and next week can be planned.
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
