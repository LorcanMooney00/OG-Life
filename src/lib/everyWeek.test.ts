import { expect, it } from 'vitest'
import { collectOccurrencesInRange } from './calendarOccurrences'
import { parseYmd } from './date'
import { specialFirst } from './everyWeek'
import { newEvent } from './newEvent'

it('puts what is only on a day before what is there every week', () => {
  const plan = (
    title: string,
    eventTime: string,
    recurrence: 'none' | 'daily' | 'weekly' | 'monthly' = 'none',
  ) => newEvent({ title, eventDate: '2026-12-16', eventTime, recurrence })
  const day = parseYmd('2026-12-16')
  const plans = collectOccurrencesInRange(
    [
      plan('Concert', '18:00'),
      plan('Walk', '07:00', 'daily'),
      plan('Bins', '08:00', 'weekly'),
      plan('Rent', '09:00', 'monthly'),
    ],
    day,
    day,
  )
  const titles = (rows: typeof plans) => rows.map(({ event }) => event.title)
  expect(titles(specialFirst(plans))).toEqual([
    'Rent',
    'Concert',
    'Walk',
    'Bins',
  ])
  expect(titles(plans)).toEqual(['Walk', 'Bins', 'Rent', 'Concert'])
})
