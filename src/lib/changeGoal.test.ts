import { describe, expect, it } from 'vitest'
import { changeGoal, readAnswers, type Answers } from './changeGoal'
import { parseYmd } from './date'
import { newGoal, type Goal } from './goals'

// Thursday 24 December 2026.
const today = parseYmd('2026-12-24')
const goal = (changes: Partial<Goal> = {}) =>
  newGoal({
    title: 'Swim',
    creator: 'me',
    kind: 'day',
    start: '2026-12-24',
    ...changes,
  })
const change = (from: Goal, answers: Answers, open = today) =>
  changeGoal(from, answers, open, today)

describe('changing a goal on its slip', () => {
  it('touches nothing but the words when only they are changed', () => {
    const swim = goal({ repeat: 'weekdays', done: ['2026-12-19'] })
    const next = change(swim, { title: ' Swim far ' })
    expect(next).toEqual({ ...swim, title: 'Swim far' })
    expect(next.done).toBe(swim.done)
  })

  it('keeps the old words when the new ones are blank', () => {
    expect(change(goal(), { title: '  ' }).title).toBe('Swim')
  })

  it('starts on a day that suits how often it comes', () => {
    expect(change(goal(), { repeat: 'weekends' }).start).toBe('2026-12-26')
    const saturday = goal({ start: '2026-12-26' })
    expect(change(saturday, { repeat: 'weekdays' }).start).toBe('2026-12-28')
  })

  it('leaves a half-typed date alone', () => {
    expect(change(goal(), { start: '' }).start).toBe('')
  })

  it('takes the ticks of a day along to its week, and back', () => {
    const thursdays = goal({
      start: '2026-12-03',
      repeat: 'weekly',
      done: ['2026-12-10', '2026-12-24'],
      skipped: ['2026-12-17'],
    })
    const weeks = change(thursdays, { kind: 'week' })
    expect(weeks).toMatchObject({
      kind: 'week',
      start: '2026-11-30',
      repeat: 'weekly',
      done: ['2026-12-07', '2026-12-21'],
      skipped: ['2026-12-14'],
    })
    expect(change(weeks, { kind: 'day' })).toEqual(thursdays)
  })

  it('makes something for every day come every week', () => {
    const daily = goal({
      start: '2026-12-01',
      repeat: 'daily',
      done: ['2026-12-22', '2026-12-23'],
      skipped: ['2026-12-21', '2026-12-15'],
    })
    expect(change(daily, { kind: 'week' })).toMatchObject({
      start: '2026-11-30',
      repeat: 'weekly',
      done: ['2026-12-21'],
      skipped: [],
    })
  })

  it('takes the ticks of a day along to its month, and back', () => {
    const monthly = goal({
      start: '2026-10-24',
      repeat: 'monthly',
      done: ['2026-10-24', '2026-12-24'],
      skipped: ['2026-11-24'],
    })
    const months = change(monthly, { kind: 'month' })
    expect(months).toMatchObject({
      kind: 'month',
      start: '2026-10-01',
      repeat: 'monthly',
      done: ['2026-10-01', '2026-12-01'],
      skipped: ['2026-11-01'],
    })
    expect(change(months, { kind: 'day' })).toEqual(monthly)
  })

  it('goes from a week to its month, and back to the week that is open', () => {
    const weekly = goal({
      kind: 'week',
      start: '2026-12-07',
      repeat: 'weekly',
      done: ['2026-12-07', '2026-12-14'],
      skipped: ['2026-12-21'],
    })
    const month = change(weekly, { kind: 'month' })
    // A week that was left out is not the whole month.
    expect(month).toMatchObject({
      start: '2026-12-01',
      repeat: 'monthly',
      done: ['2026-12-01'],
      skipped: [],
    })
    expect(change(month, { kind: 'week' })).toMatchObject({
      start: '2026-12-21',
      repeat: 'monthly',
      done: ['2026-12-21'],
    })
    // The Monday of a week can still be in the month before.
    const newYear = goal({ kind: 'week', start: '2026-12-28' })
    const friday = parseYmd('2027-01-01')
    expect(change(newYear, { kind: 'month' }, friday).start).toBe('2027-01-01')
  })

  it('is on the last day of a shorter month when it had a later one', () => {
    const february = goal({ kind: 'month', start: '2027-02-01' })
    const open = parseYmd('2027-03-31')
    expect(change(february, { kind: 'day' }, open).start).toBe('2027-02-28')
  })

  it('stops after the month that is open', () => {
    const monthly = goal({
      kind: 'month',
      start: '2026-10-01',
      repeat: 'monthly',
    })
    expect(change(monthly, { repeat: 'once' })).toEqual({
      ...monthly,
      until: '2026-12-31',
    })
  })

  it('moves ticks within their week when the day changes', () => {
    const tuesdays = goal({
      start: '2026-12-01',
      repeat: 'weekly',
      done: ['2026-12-15', '2026-12-22'],
    })
    expect(change(tuesdays, { start: '2026-12-02' }).done).toEqual([
      '2026-12-16',
      '2026-12-23',
    ])
    // Nothing comes before the first day, so there is nowhere to move them to.
    expect(change(tuesdays, { start: '2026-12-23' }).done).toEqual([
      '2026-12-15',
      '2026-12-23',
    ])
  })

  it('takes along who ticked it, and that they did it together', () => {
    const hand = { by: 'alex', at: '2026-12-22T19:00:00.000Z', together: true }
    const bins = goal({
      ...{ start: '2026-12-22', repeat: 'weekly', done: ['2026-12-22'] },
      hands: { '2026-12-22': hand },
    })
    const next = change(bins, { start: '2026-12-23' })
    expect(next.done).toEqual(['2026-12-23'])
    expect(next.hands).toEqual({ '2026-12-23': hand })
  })

  it('moves to another day in its own weeks, with its ticks', () => {
    const thursdays = goal({
      start: '2026-12-03',
      repeat: 'biweekly',
      done: ['2026-12-03', '2026-12-17'],
    })
    expect(change(thursdays, { weekday: 1 })).toMatchObject({
      start: '2026-12-01',
      done: ['2026-12-01', '2026-12-15'],
    })
  })

  it('is as it was when a wrong day is put right', () => {
    const starts = ['2026-09-03', '2026-12-22', '2026-12-24', '2027-01-06']
    for (const start of starts) {
      const bins = goal({ start, repeat: 'biweekly', done: [start] })
      const weekday = (parseYmd(start).getDay() + 6) % 7
      expect(change(bins, { weekday })).toEqual(bins)
    }
  })

  it('does not move what is still to come to a day that is over', () => {
    const from = (start: string, weekday: number) =>
      change(goal({ repeat: 'weekly' }), { start, weekday }).start
    expect(from('2026-12-24', 1)).toBe('2026-12-29')
    expect(from('2026-12-24', 6)).toBe('2026-12-27')
    expect(from('2026-12-31', 1)).toBe('2026-12-29')
    // A date that is only half typed.
    expect(from('', 1)).toBe('2026-12-29')
  })

  it('leaves two that take turns in their own weeks', () => {
    const waste = goal({ repeat: 'biweekly' })
    const compost = goal({ repeat: 'biweekly', start: '2026-12-31' })
    expect(change(compost, { weekday: 1 }).start).toBe('2026-12-29')
    expect(change(waste, { weekday: 1 }).start).toBe('2027-01-05')
    const oven = goal({ kind: 'week', start: '2026-12-21', repeat: 'biweekly' })
    expect(change(oven, { kind: 'day', weekday: 1 }).start).toBe('2027-01-05')
  })

  it('ends with the open page when it is to come once, whatever day was tapped', () => {
    const done = ['2026-12-10', '2026-12-17', '2026-12-24']
    const thursdays = goal({ start: '2026-09-03', repeat: 'weekly', done })
    const once = change(thursdays, { repeat: 'once' })
    expect(once).toMatchObject({ repeat: 'weekly', until: '2026-12-24', done })
    expect(change(thursdays, { weekday: 4, repeat: 'once' })).toEqual(once)
  })

  it('never ticks another day of something that comes more than once', () => {
    const daily = goal({
      start: '2026-12-01',
      repeat: 'daily',
      done: ['2026-12-19'],
    })
    expect(change(daily, { repeat: 'weekdays' }).done).toEqual(['2026-12-19'])
  })

  it('never ticks a day that is still to come', () => {
    const thursdays = goal({
      start: '2026-12-03',
      repeat: 'weekly',
      done: ['2026-12-17', '2026-12-24'],
    })
    const saturdays = change(thursdays, { start: '2026-12-05' })
    expect(saturdays.done).toEqual(['2026-12-19'])
    const done = goal({ done: ['2026-12-24'] })
    for (const start of ['2026-12-26', '2026-12-30'])
      expect(change(done, { start }).done).toEqual([])
    expect(change(done, { start: '2026-12-22' }).done).toEqual(['2026-12-22'])
  })

  it('finds ticks again when how often is put back', () => {
    const weekly = goal({
      start: '2026-12-03',
      repeat: 'weekly',
      done: ['2026-12-03', '2026-12-10'],
    })
    const biweekly = change(weekly, { repeat: 'biweekly' })
    expect(change(biweekly, { repeat: 'weekly' })).toEqual(weekly)
  })

  it('ends what comes again with the open page when it is to come once', () => {
    const daily = goal({
      start: '2026-12-01',
      repeat: 'daily',
      done: ['2026-12-22'],
    })
    expect(change(daily, { repeat: 'once' })).toEqual({
      ...daily,
      until: '2026-12-24',
    })
    const weekly = goal({ kind: 'week', start: '2026-12-07', repeat: 'weekly' })
    expect(change(weekly, { repeat: 'once' }).until).toBe('2026-12-27')
  })

  it('comes once if it has been nowhere yet, or is given another day', () => {
    const weekly = goal({
      repeat: 'weekly',
      until: '2027-03-01',
      done: ['2026-12-24', '2026-12-31'],
      skipped: ['2027-01-07'],
    })
    expect(change(weekly, { repeat: 'once' })).toMatchObject({
      start: '2026-12-24',
      repeat: 'once',
      until: null,
      done: ['2026-12-24'],
      skipped: [],
    })
    const old = goal({ start: '2026-12-01', repeat: 'daily' })
    const once = change(old, { repeat: 'once', start: '2026-12-30' })
    expect(once).toMatchObject({ start: '2026-12-30', repeat: 'once' })
  })

  it('is still done when it comes again', () => {
    const done = goal({ done: ['2026-12-24'] })
    expect(change(done, { repeat: 'biweekly' }).done).toEqual(['2026-12-24'])
  })

  it('has reached an aim only if it was done, not if it was ticked daily', () => {
    const done = goal({ done: ['2026-12-24'] })
    expect(change(done, { kind: 'aim' })).toMatchObject({
      start: '2026-12-24',
      done: ['2026-12-24'],
    })
    const daily = goal({ repeat: 'daily', done: ['2026-12-24'] })
    expect(change(daily, { kind: 'aim' })).toMatchObject({
      repeat: 'once',
      done: [],
    })
  })

  it('puts an aim on the page that is open, and keeps when it was set', () => {
    const aim = goal({ kind: 'aim', start: '2026-11-02', until: '2027-03-01' })
    const tuesday = parseYmd('2026-12-29')
    expect(change(aim, { until: null })).toEqual({ ...aim, until: null })
    expect(change(aim, { kind: 'day' }, tuesday)).toMatchObject({
      start: '2026-12-29',
      until: null,
    })
    expect(change(aim, { kind: 'week' }, tuesday).start).toBe('2026-12-28')
  })
})

describe('the words of a new goal on its slip', () => {
  const read = (answers: Answers) => readAnswers(answers, today)

  it('takes how often and from when from the words', () => {
    expect(read({ title: 'Bins out every other Tuesday' })).toEqual({
      title: 'Bins out',
      repeat: 'biweekly',
      start: '2026-12-29',
    })
  })

  it('takes "every month" for any day of one', () => {
    const title = 'Change the sheets every month'
    expect(read({ title, kind: 'month' })).toEqual({
      title: 'Change the sheets',
      kind: 'month',
      repeat: 'monthly',
    })
  })

  it('puts what was picked by hand first', () => {
    const title = 'Bins out every other Tuesday'
    expect(read({ title, repeat: 'once' })).toEqual({ title, repeat: 'once' })
    expect(read({ title, start: '2027-01-05' })).toMatchObject({
      repeat: 'biweekly',
      start: '2027-01-05',
    })
  })

  it('leaves the words alone where they do not fit', () => {
    const swim = { title: 'Swim every Tuesday' }
    expect(read({ ...swim, kind: 'aim' })).toEqual({ ...swim, kind: 'aim' })
    expect(read({ ...swim, kind: 'week' })).toEqual({ ...swim, kind: 'week' })
    expect(read({ ...swim, kind: 'month' })).toEqual({ ...swim, kind: 'month' })
    expect(read({ title: 'Buy a cake' })).toEqual({ title: 'Buy a cake' })
  })
})
