import { describe, expect, it } from 'vitest'
import type { CalendarEvent } from '../types'
import { toYmd } from './date'
import { newEvent } from './newEvent'
import { byMonth, findPlans, listDays, type Day } from './upcoming'

const today = '2026-12-24'
const loaded = { start: '2026-11-23', end: '2027-07-24' }
const plan = (
  title: string,
  eventDate: string,
  changes: Partial<CalendarEvent> = {},
) => newEvent({ id: title, title, eventDate, ...changes })
const names = (days: Day[]) =>
  days.map(({ ymd, plans }) => [ymd, ...plans.map(({ event }) => event.title)])

describe('the list of days', () => {
  it('writes out what is there every day once, under the rest', () => {
    const days = listDays(
      [
        plan('Vitamins', '2026-11-03', { recurrence: 'daily' }),
        plan('Stretch', '2027-01-04', { recurrence: 'daily' }),
        plan('Dentist', today, { eventTime: '15:30' }),
        plan('Visit Dad', '2026-12-27'),
      ],
      loaded,
      today,
    )
    expect(names(days)).toEqual([
      [today, 'Dentist', 'Vitamins'],
      ['2026-12-27', 'Visit Dad'],
      ['2027-01-04', 'Stretch'],
    ])
  })
  it('keeps every day of a run that ends', () => {
    const away = plan('Away in Cork', '2026-12-29', {
      recurrence: 'daily',
      recurrenceEndDate: '2026-12-31',
    })
    expect(listDays([away], loaded, today)).toHaveLength(3)
  })
  it('goes from one month into the next', () => {
    const rent = plan('Rent', '2026-12-31', { recurrence: 'monthly' })
    const end = '2027-03-01'
    const months = byMonth(listDays([rent], { ...loaded, end }, today))
    expect(months.map(({ month, days }) => [month, days[0].ymd])).toEqual([
      ['2026-12', '2026-12-31'],
      ['2027-01', '2027-01-31'],
      ['2027-02', '2027-02-28'],
    ])
  })
})

describe('searching', () => {
  const find = (events: CalendarEvent[], words: string) =>
    findPlans(events, words, loaded, today)

  it('finds what repeats once, the next time it comes', () => {
    const gym = plan('Gym', '2026-12-01', { recurrence: 'weekly' })
    const { coming, gone } = find([gym], 'gym')
    expect(names(coming)).toEqual([['2026-12-29', 'Gym']])
    expect(gone).toEqual([])
  })
  it('puts what is next first, and what is over last, the latest first', () => {
    const events = ['2026-12-02', '2027-05-01', '2026-12-16', today].map(
      (day) => plan('Dentist ' + day, day),
    )
    const { coming, gone } = find(events, 'dentist')
    expect([...coming, ...gone].map(({ ymd }) => ymd)).toEqual([
      today,
      '2027-05-01',
      '2026-12-16',
      '2026-12-02',
    ])
  })
  it('looks in notes too, for all of the words in any order', () => {
    const dinner = plan('Dinner', '2026-12-31', { notes: 'Bring the pudding' })
    expect(find([dinner], 'pudding dinner').coming).toHaveLength(1)
    expect(find([dinner], 'pudding lunch').coming).toHaveLength(0)
  })
  it('does not mind accents, capitals or the kind of apostrophe', () => {
    const party = plan('Oisín’s party', '2026-12-31')
    expect(find([party], "OISIN'S").coming).toHaveLength(1)
  })
  it('keeps to-dos for any day of a week apart', () => {
    const events = [
      plan('Paint the gate', '2026-12-14', { forWeek: true }),
      plan('Oil the gate', '2026-12-14', {
        forWeek: true,
        recurrence: 'biweekly',
      }),
      plan('Collect the gate', '2026-12-30'),
    ]
    const { coming, anyDay } = find(events, 'gate')
    expect(names(coming)).toEqual([['2026-12-30', 'Collect the gate']])
    expect(
      anyDay.map(({ monday, plans }) => [toYmd(monday), plans[0].event.title]),
    ).toEqual([
      ['2026-12-28', 'Oil the gate'],
      ['2026-12-14', 'Paint the gate'],
    ])
  })
})
