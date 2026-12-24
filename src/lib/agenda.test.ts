import { describe, expect, it } from 'vitest'
import type { CalendarEvent } from '../types'
import { toYmd } from './date'
import { thingOn } from './byDay'
import { newEvent } from './newEvent'
import { dueAt, inDays, newReminder, type DatedReminder } from './reminders'
import { byMonth, findPlans, listDays, type Day } from './agenda'

const today = '2026-12-24'
const loaded = { start: '2026-11-23', end: '2027-07-24' }
const plan = (
  title: string,
  eventDate: string,
  changes: Partial<CalendarEvent> = {},
) => newEvent({ id: title, title, eventDate, ...changes })
const names = (days: Day[]) =>
  days.map(({ ymd, plans }) => [ymd, ...plans.map((on) => thingOn(on).title)])
/** One reminder that was due yesterday, and is at the top of today for it. */
const car = newReminder('Book the car service', dueAt('2026-12-23', '09:00'))
const overdue = inDays([car], today, [car.id], [car.id])

describe('the list of days', () => {
  it('writes out what is there every day once, under the rest', () => {
    const days = listDays(
      [
        plan('Vitamins', '2026-11-03', { recurrence: 'daily' }),
        plan('Stretch', '2027-01-04', { recurrence: 'daily' }),
        plan('Dentist', today, { eventTime: '15:30' }),
        plan('Visit Dad', '2026-12-27'),
      ],
      [],
      today,
      loaded.end,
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
    expect(listDays([away], [], today, loaded.end)).toHaveLength(3)
  })
  it('leaves out what has been', () => {
    const gone = plan('Visit Dad', '2026-12-23')
    expect(listDays([gone], [], today, loaded.end)).toEqual([])
  })
  it('puts what a later week is for before its days, the first time', () => {
    const everyWeek = { forWeek: true, recurrence: 'weekly' } as const
    const days = listDays(
      [
        plan('Hoover', '2026-12-14', everyWeek),
        plan('Water the plants', '2027-01-04', everyWeek),
        plan('Clean the oven', '2026-12-28', { forWeek: true }),
        plan('Train to Cork', '2026-12-28'),
      ],
      [],
      today,
      loaded.end,
    )
    expect(names(days)).toEqual([
      ['2026-12-28', 'Clean the oven'],
      ['2026-12-28', 'Train to Cork'],
      ['2027-01-04', 'Water the plants'],
    ])
    expect(days.map(({ anyDay }) => !!anyDay)).toEqual([true, false, true])
  })
  it('goes from one month into the next', () => {
    const rent = plan('Rent', '2026-12-31', { recurrence: 'monthly' })
    const months = byMonth(listDays([rent], [], today, '2027-03-01'))
    expect(months.map(({ month, days }) => [month, days[0].ymd])).toEqual([
      ['2026-12', '2026-12-31'],
      ['2027-01', '2027-01-31'],
      ['2027-02', '2027-02-28'],
    ])
  })
})

describe('reminders in the list of days', () => {
  it('are at the top of today while they are overdue', () => {
    const vitamins = plan('Vitamins', '2026-11-03', { recurrence: 'daily' })
    const days = listDays([vitamins], overdue, today, loaded.end)
    expect(names(days)).toEqual([[today, 'Book the car service', 'Vitamins']])
  })
})

describe('searching', () => {
  const find = (
    events: CalendarEvent[],
    words: string,
    reminders: DatedReminder[] = [],
  ) => findPlans(events, reminders, words, loaded, today)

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
  it('finds reminders too, among the plans', () => {
    const plans = [plan('Car wash', today), plan('Dentist', today)]
    const { coming, gone } = find(plans, 'car', overdue)
    expect(names(coming)).toEqual([[today, 'Book the car service', 'Car wash']])
    expect(gone).toEqual([])
  })
  it('finds a reminder whatever its day is, as every one is loaded', () => {
    const tax = newReminder('Renew the car tax', dueAt('2027-11-19', '09:00'))
    const old = newReminder('Clean the car', dueAt('2025-10-10', '09:00'))
    const wash = plan('Car wash', '2026-12-28')
    const reminders = inDays([tax, old, car], today, [car.id], [car.id])
    const { coming, gone } = find([wash], 'car', reminders)
    expect(names(coming)).toEqual([
      [today, 'Book the car service'],
      ['2026-12-28', 'Car wash'],
      ['2027-11-19', 'Renew the car tax'],
    ])
    expect(names(gone)).toEqual([['2025-10-10', 'Clean the car']])
  })
  it('looks in notes too, for all of the words in any order', () => {
    const dinner = plan('Dinner', '2026-12-31', { notes: 'Bring the pudding' })
    expect(find([dinner], 'pudding dinner').coming).toHaveLength(1)
    expect(find([dinner], 'pudding lunch').coming).toHaveLength(0)
  })
  it('does not mind accents, capitals, apostrophes or dashes', () => {
    const party = plan('Oisín’s Wi-Fi party', '2026-12-31')
    for (const words of ["OISIN'S", 'oisins', 'wifi', 'wi-fi - party'])
      expect(find([party], words).coming).toHaveLength(1)
    expect(find([party], '-').coming).toHaveLength(0)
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
