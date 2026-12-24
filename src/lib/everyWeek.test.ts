import { expect, it } from 'vitest'
import { collectOccurrencesInRange } from './calendarOccurrences'
import { parseYmd } from './date'
import { everyDay, everyWeek, specialFirst } from './everyWeek'
import { newEvent } from './newEvent'

it('puts what is only on a day first, and what is there every day last', () => {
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
    'Bins',
    'Walk',
  ])
  expect(titles(plans)).toEqual(['Walk', 'Bins', 'Rent', 'Concert'])
})

it('counts a run of days that ends as something special', () => {
  const [plan] = collectOccurrencesInRange(
    [
      newEvent({
        title: 'Away in Cork',
        eventDate: '2026-12-26',
        recurrence: 'daily',
        recurrenceEndDate: '2026-12-30',
      }),
    ],
    parseYmd('2026-12-27'),
    parseYmd('2026-12-27'),
  )
  expect(everyDay(plan)).toBe(false)
  expect(everyWeek(plan)).toBe(false)
})
