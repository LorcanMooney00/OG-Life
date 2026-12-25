import { describe, expect, it } from 'vitest'
import {
  alertAt,
  alertFor,
  alertTime,
  nextAlert,
  usualAlert,
} from './goalAlert'
import { newGoal, tick, without, type Goal } from './goals'

// A Thursday, just after ten.
const now = new Date(2026, 11, 24, 10, 10)
const goal = (start: string, changes: Partial<Goal> = {}) =>
  newGoal({ title: 'Bins', creator: 'me', kind: 'day', start, ...changes })
const evening = alertAt({ days: -1, time: '19:00' })
const next = (goal: Goal, at = now) =>
  nextAlert(goal, at)?.toLocaleString('sv').slice(0, 16)

describe('the time of an alert', () => {
  it('is kept as minutes from the start of the day', () => {
    expect(evening).toBe(-300)
    for (const alert of [-1440, -300, -1, 0, 545, 1439, 1440, 10079, 44639])
      expect(alertAt(alertTime(alert))).toBe(alert)
    expect(alertTime(-1440)).toEqual({ days: -1, time: '00:00' })
    expect(alertTime(545)).toEqual({ days: 0, time: '09:05' })
  })
})

describe('the alert of a goal that is of another kind now', () => {
  const at = (days: number, time: string) => alertAt({ days, time })

  it('stays at the same moment in its week', () => {
    const friday = goal('2026-12-26', { alert: evening })
    expect(alertFor(friday, 'week')).toBe(at(4, '19:00'))
    expect(alertFor({ ...friday, alert: at(0, '09:00') }, 'week')).toBe(
      at(5, '09:00'),
    )
    const aim = goal('2026-10-01', { kind: 'aim', until: '2027-03-02' })
    expect(alertFor({ ...aim, alert: evening }, 'week')).toBe(at(0, '19:00'))
  })

  it('stays on the same date in its month', () => {
    const boxing = goal('2026-12-26', { alert: evening })
    expect(alertFor(boxing, 'month')).toBe(at(24, '19:00'))
    const newYear = goal('2027-01-01', { alert: evening })
    expect(alertFor(newYear, 'month')).toBe(at(0, '19:00'))
    const week = goal('2026-12-21', { kind: 'week', alert: at(5, '10:00') })
    expect(alertFor(week, 'month')).toBe(at(25, '10:00'))
    // That Saturday is in the next month.
    const last = { ...week, start: '2026-12-28' }
    expect(alertFor(last, 'month')).toBe(at(30, '10:00'))
    // The 26th is a Saturday, and so is the one of any week.
    const month = goal('2026-12-01', { kind: 'month', alert: at(25, '10:00') })
    expect(alertFor(month, 'week')).toBe(at(5, '10:00'))
    expect(alertFor(month, 'day')).toBe(at(0, '10:00'))
    expect(alertFor(month, 'month')).toBe(at(25, '10:00'))
  })

  it('is on a day that kind has', () => {
    const monday = goal('2026-12-28', { alert: evening })
    expect(alertFor(monday, 'week')).toBe(at(0, '19:00'))
    expect(alertFor(monday, 'aim')).toBe(evening)
    const week = goal('2026-12-28', { kind: 'week', alert: at(5, '10:00') })
    expect(alertFor(week, 'day')).toBe(at(0, '10:00'))
    expect(alertFor(week, 'week')).toBe(at(5, '10:00'))
    expect(alertFor(goal('2026-12-28'), 'week')).toBeNull()
  })
})

describe('the next alert', () => {
  const bins = goal('2026-12-15', { repeat: 'biweekly', alert: evening })

  it('is the evening before the next time it comes', () => {
    expect(next(bins)).toBe('2026-12-28 19:00')
    expect(next(bins, new Date(2026, 11, 28, 19, 0))).toBe('2027-01-11 19:00')
  })

  it('leaves out what is ticked or skipped', () => {
    expect(next(tick(bins, '2026-12-29'))).toBe('2027-01-11 19:00')
    expect(next(without(bins, '2026-12-29'))).toBe('2027-01-11 19:00')
    const once = goal('2026-12-29', { alert: evening })
    expect(next(once)).toBe('2026-12-28 19:00')
    expect(next(tick(once, '2026-12-24'))).toBeUndefined()
  })

  it('is none without a bell, or once it is over', () => {
    expect(next(goal('2026-12-29'))).toBeUndefined()
    expect(next(goal('2026-12-24', { alert: evening }))).toBeUndefined()
    expect(next({ ...bins, until: '2026-12-28' })).toBeUndefined()
  })

  it('counts from the Monday of a week', () => {
    const alert = alertAt({ days: 5, time: '10:00' })
    const hoover = goal('2026-12-21', { kind: 'week', repeat: 'weekly', alert })
    expect(next(hoover)).toBe('2026-12-26 10:00')
    expect(next(tick(hoover, '2026-12-21'))).toBe('2027-01-02 10:00')
  })

  it('counts from the first of a month, and stays inside a shorter one', () => {
    const sheets = goal('2026-12-01', { kind: 'month', repeat: 'monthly' })
    const on = (days: number) => ({
      ...sheets,
      alert: alertAt({ days, time: '10:00' }),
    })
    expect(next(on(25))).toBe('2026-12-26 10:00')
    expect(next(on(14))).toBe('2027-01-15 10:00')
    expect(next(tick(on(30), '2026-12-01'))).toBe('2027-01-31 10:00')
    const february = new Date(2027, 1, 1)
    for (const days of [27, 28, 30])
      expect(next(on(days), february)).toBe('2027-02-28 10:00')
    expect(next(on(28), new Date(2028, 1, 1))).toBe('2028-02-29 10:00')
  })

  it('counts from the day to reach an aim by', () => {
    const aim = goal('2026-10-01', { kind: 'aim', alert: evening })
    expect(next(aim)).toBeUndefined()
    expect(next({ ...aim, until: '2027-03-01' })).toBe('2027-02-28 19:00')
  })

  it('stays at the same time when the clocks change', () => {
    const daily = goal('2026-12-01', { repeat: 'daily', alert: evening })
    expect(next(daily, new Date(2027, 2, 27, 20))).toBe('2027-03-28 19:00')
  })
})

describe('what is suggested', () => {
  const said = (goal: Goal, at = now) => alertTime(usualAlert(goal, at))

  it('suits how often it comes', () => {
    expect(said(goal('2026-12-29'))).toEqual({ days: -1, time: '19:00' })
    const daily = goal('2026-12-01', { repeat: 'daily' })
    expect(said(daily)).toEqual({ days: 0, time: '19:00' })
    const week = goal('2026-12-21', { kind: 'week' })
    expect(said(week)).toEqual({ days: 5, time: '10:00' })
  })

  it('is still to come', () => {
    expect(said(goal('2026-12-24'))).toEqual({ days: 0, time: '11:00' })
    const sunday = new Date(2026, 11, 27, 20, 30)
    const week = goal('2026-12-21', { kind: 'week' })
    expect(said(week, sunday)).toEqual({ days: 6, time: '21:00' })
    const month = goal('2026-12-01', { kind: 'month' })
    expect(said(month)).toEqual({ days: 23, time: '11:00' })
    expect(said({ ...month, start: '2027-01-01' })).toEqual({
      days: 14,
      time: '10:00',
    })
  })
})
