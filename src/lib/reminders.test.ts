import { describe, expect, it } from 'vitest'
import {
  dayOf,
  dueAt,
  inDays,
  isOverdue,
  isTooLate,
  newReminder,
  suggestedTime,
  timeOf,
  whenToRemind,
} from './reminders'

const today = '2026-12-24'
const at = (time: string, day = today) => new Date(day + 'T' + time)
const due = (day: string, time: string, done = false) => ({
  ...newReminder(day + ' ' + time, dueAt(day, time)),
  id: day + ' ' + time,
  done,
})

it('keeps the day and the time that were chosen', () => {
  for (const day of ['2026-03-29', '2026-07-01', '2026-10-25', '2026-12-31'])
    for (const time of ['00:00', '09:05', '23:59']) {
      const reminder = due(day, time)
      expect([dayOf(reminder), timeOf(reminder)]).toEqual([day, time])
    }
})

it('is overdue from its time on, until it is ticked', () => {
  const vet = due(today, '16:50')
  expect(isOverdue(vet, at('16:49'))).toBe(false)
  expect(isOverdue(vet, at('16:50'))).toBe(true)
  expect(isOverdue({ ...vet, done: true }, at('18:00'))).toBe(false)
})

it('is too late for an alert after a quarter of an hour', () => {
  const isLate = (now: string) => isTooLate(today + 'T16:50', at(now))
  expect(['16:40', '16:51', '17:04'].map(isLate)).toEqual([false, false, false])
  expect(isLate('17:05')).toBe(true)
  // While a day is being typed there may be none.
  expect(isTooLate('T16:50', at('17:05'))).toBe(false)
})

it.each([
  ['the next full hour today', today, '10:20', today, '11:00'],
  ['today if the day is over', '2026-12-10', '10:20', today, '11:00'],
  [
    'nine in the morning later on',
    '2026-12-28',
    '10:20',
    '2026-12-28',
    '09:00',
  ],
  ['tomorrow late at night', today, '23:10', '2026-12-25', '09:00'],
])('suggests %s', (_, day, now, ymd, time) => {
  expect(whenToRemind(day, at(now))).toEqual({ ymd, time })
})
it('suggests nine for an event on a day that is over', () => {
  expect(suggestedTime('2026-12-10', at('10:20'))).toBe('09:00')
})

describe('in a list of days', () => {
  const car = due('2026-12-23', '09:00')
  const vet = due('2026-12-26', '16:50')
  const post = due(today, '08:00', true)

  it('each is on its own day, soonest first', () => {
    const days = inDays([vet, post, car], today, [car.id])
    expect(days.map(({ ymd, time }) => [ymd, time])).toEqual([
      ['2026-12-23', '09:00'],
      [today, '08:00'],
      ['2026-12-26', '16:50'],
    ])
    expect(days.map(({ overdue }) => overdue)).toEqual([true, false, false])
  })
  it('the ones that are to come first are at the top of today', () => {
    const [first, ...rest] = inDays([post, car], today, [car.id], [car.id])
    expect(first).toMatchObject({ ymd: today, time: '09:00', first: true })
    expect(rest).toMatchObject([{ ymd: today, first: false }])
  })
})
