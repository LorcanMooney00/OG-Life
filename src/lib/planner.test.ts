import { describe, expect, it } from 'vitest'
import type { CalendarEvent, ShoppingItem } from '../types'
import { applyChange, invertChange, mergePlan } from './planner'
import { collectOccurrencesInRange } from './calendarOccurrences'
import { parseYmd } from './date'
import { MAX_ITEM_NAME, parseShoppingList } from './shoppingList'

const event = (changes: Partial<CalendarEvent>): CalendarEvent => ({
  id: 'e',
  title: 'Event',
  notes: '',
  eventDate: '2026-01-31',
  eventTime: null,
  recurrence: 'none',
  recurrenceEndDate: null,
  isAnniversary: false,
  createdAt: '',
  ...changes,
})
const days = (e: CalendarEvent, from: string, to: string) =>
  collectOccurrencesInRange([e], parseYmd(from), parseYmd(to)).map((o) => o.ymd)

describe('applyChange', () => {
  const row = (id: string, name = id): ShoppingItem => ({
    id,
    name,
    quantity: '1',
    purchased: false,
    sortOrder: 0,
    createdAt: '',
  })
  it('edits in place, removes and appends', () => {
    expect(
      applyChange([row('a'), row('b'), row('c')], {
        prev: [row('b'), row('c')],
        next: [row('b', 'B'), row('d')],
      }).map((r) => r.name),
    ).toEqual(['a', 'B', 'd'])
  })
  it('round trips through undo', () => {
    const change = { prev: [row('b')], next: [] }
    const after = applyChange([row('a'), row('b')], change)
    expect(applyChange(after, invertChange(change)).map((r) => r.id)).toEqual([
      'a',
      'b',
    ])
  })
})

describe('saving a form that has been open for a while', () => {
  const opened = event({ eventTime: '19:00', endTime: '20:00', forWeek: false })
  it('keeps what someone else has changed since', () => {
    const now = { ...opened, title: 'Dinner', eventDate: '2026-02-07' }
    const edited = { ...opened, notes: 'Bring wine' }
    expect(mergePlan(now, opened, edited)).toEqual({
      ...now,
      notes: 'Bring wine',
    })
  })
  it('takes when it happens from one of them, never half from each', () => {
    const now = { ...opened, eventTime: '20:00', endTime: '21:00' }
    const edited = { ...opened, endTime: '19:30' }
    expect(mergePlan(now, opened, edited)).toEqual(edited)
  })
  it('changes nothing when nothing was changed here', () => {
    const now = { ...opened, title: 'Dinner', recurrence: 'weekly' } as const
    expect(mergePlan(now, opened, opened)).toEqual(now)
  })
})

describe('calendar occurrences', () => {
  it('clamps monthly events to the last day without drifting', () =>
    expect(
      days(event({ recurrence: 'monthly' }), '2026-01-01', '2026-04-30'),
    ).toEqual(['2026-01-31', '2026-02-28', '2026-03-31', '2026-04-30']))
  it('returns a leap day to 29 February', () =>
    expect(
      days(
        event({ eventDate: '2024-02-29', recurrence: 'yearly' }),
        '2027-01-01',
        '2028-12-31',
      ),
    ).toEqual(['2027-02-28', '2028-02-29']))
  it('keeps the fortnight in step far from the start date', () =>
    expect(
      days(
        event({ eventDate: '2020-01-06', recurrence: 'biweekly' }),
        '2026-06-01',
        '2026-06-30',
      ),
    ).toEqual(['2026-06-01', '2026-06-15', '2026-06-29']))
  it('includes the last day of a series', () =>
    expect(
      days(
        event({ recurrence: 'daily', recurrenceEndDate: '2026-02-02' }),
        '2026-02-01',
        '2026-02-28',
      ),
    ).toEqual(['2026-02-01', '2026-02-02']))
  it('lists all-day events before timed ones', () =>
    expect(
      collectOccurrencesInRange(
        [
          event({ id: 'late', eventTime: '19:00' }),
          event({ id: 'early', eventTime: '09:30' }),
          event({ id: 'all-day' }),
        ],
        parseYmd('2026-01-31'),
        parseYmd('2026-01-31'),
      ).map((o) => o.event.id),
    ).toEqual(['all-day', 'early', 'late']))
})

describe('parseShoppingList', () => {
  it('reads multipliers, bullets and duplicates', () =>
    expect(
      parseShoppingList('- 2 x Milk\nApples x 6\n2% milk\nmilk\n\n', []),
    ).toEqual({
      entries: [
        { name: 'Milk', quantity: '2' },
        { name: 'Apples', quantity: '6' },
        { name: '2% milk', quantity: undefined },
      ],
      skipped: 1,
    }))
  it('shortens a line that is too long to save', () =>
    expect(parseShoppingList('x'.repeat(900), []).entries[0].name).toHaveLength(
      MAX_ITEM_NAME,
    ))
})
