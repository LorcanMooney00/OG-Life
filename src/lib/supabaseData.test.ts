import type { SupabaseClient } from '@supabase/supabase-js'
import { describe, expect, it } from 'vitest'
import type { CalendarEvent, ShoppingItem } from '../types'
import { persistCalendarChange, persistShoppingChange } from './supabaseData'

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
      },
    ])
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
