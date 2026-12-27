import { expect, it } from 'vitest'
import type { CalendarEvent } from '../../types'
import { within } from './lists'

const event = (id: string, changes: Partial<CalendarEvent>): CalendarEvent => ({
  id,
  title: id,
  notes: '',
  eventDate: '2026-03-10',
  eventTime: null,
  recurrence: 'none',
  recurrenceEndDate: null,
  isAnniversary: false,
  createdAt: '',
  ...changes,
})
const weekly = { recurrence: 'weekly' } as const

it('gives what falls on these days, and what still comes round', () => {
  const march = { start: '2026-03-01', end: '2026-03-31' }
  const events = [
    event('first day', { eventDate: '2026-03-01' }),
    event('last day', { eventDate: '2026-03-31' }),
    event('before', { eventDate: '2026-02-28' }),
    event('after', { eventDate: '2026-04-01' }),
    event('since long ago', { ...weekly, eventDate: '2020-01-01' }),
    event('until the first', {
      ...weekly,
      eventDate: '2026-01-01',
      recurrenceEndDate: '2026-03-01',
    }),
    event('over by then', {
      ...weekly,
      eventDate: '2026-01-01',
      recurrenceEndDate: '2026-02-28',
    }),
    event('not yet', { ...weekly, eventDate: '2026-04-01' }),
  ]
  expect(within(events, march).map(({ id }) => id)).toEqual([
    'first day',
    'last day',
    'since long ago',
    'until the first',
  ])
})
