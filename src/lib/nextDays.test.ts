import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { CalendarEvent } from '../types'
import { newEvent } from './newEvent'
import { nextDays } from './nextDays'
import { dueAt, inDays, newReminder } from './reminders'

const today = '2026-12-24'
const on = (eventDate: string, more: Partial<CalendarEvent> = {}) =>
  newEvent({ title: eventDate, eventDate, ...more })
const after = (day: string, ...events: CalendarEvent[]) =>
  nextDays(events, [], day, today).map(([{ ymd }]) => ymd)

describe('the next few days with plans', () => {
  beforeEach(() => {
    vi.useFakeTimers({ now: new Date(2026, 11, 24, 10) })
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  it('are three at the most, and go on into the months that follow', () => {
    const plans = ['2026-12-31', '2027-01-02', '2027-03-20', '2027-04-01']
    expect(after('2026-12-30', ...plans.map((day) => on(day)))).toEqual(
      plans.slice(0, 3),
    )
    expect(after('2026-12-31', ...plans.map((day) => on(day)))).toEqual(
      plans.slice(1),
    )
  })
  it('start with today when the day is over', () => {
    const plans = [on('2026-12-17'), on(today), on('2026-12-26')]
    expect(after('2026-12-16', ...plans)).toEqual([today, '2026-12-26'])
    expect(after(today, ...plans)).toEqual(['2026-12-26'])
  })
  it('can have nothing but a reminder on them', () => {
    const vet = newReminder('Ring the vet', dueAt('2026-12-25', '16:50'))
    const days = nextDays(
      [on('2026-12-26')],
      inDays([vet], today, []),
      today,
      today,
    )
    expect(days.map(([{ ymd }]) => ymd)).toEqual(['2026-12-25', '2026-12-26'])
  })
  it('leave out what is for any day of a week', () => {
    expect(after(today, on('2026-12-28', { forWeek: true }))).toEqual([])
  })
  it('stop where the plans of a month far away do', () => {
    const plans = [on('2028-04-20'), on('2028-07-01', { recurrence: 'yearly' })]
    expect(after('2028-03-10', ...plans)).toEqual(['2028-04-20'])
  })
})
