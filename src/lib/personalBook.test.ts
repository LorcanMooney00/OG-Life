import { beforeEach, describe, expect, it, vi } from 'vitest'
import { mondayOf } from './calendarGrid'
import { parseYmd } from './date'
import {
  firstGoalDay,
  goalsOn,
  leftOver,
  moveTo,
  readBook,
  writeBook,
  type Goal,
  type Goals,
} from './personalBook'

const goal = (
  id: string,
  start: string,
  changes: Partial<Goal> = {},
): Goal => ({
  id,
  text: id,
  start,
  repeat: 'once',
  done: [],
  skipped: [],
  ...changes,
})
const list = (goals: Goal[], order: Goals['order'] = {}): Goals => ({
  goals,
  order,
})
const ids = (goals: Goal[]) => goals.map((g) => g.id)
const onDay = (goals: Goals, day: string) => ids(goalsOn(goals, parseYmd(day)))
/** Any day will do, as it does when a page is turned. */
const inWeek = (goals: Goals, day: string) =>
  ids(goalsOn(goals, mondayOf(parseYmd(day))))

describe('goals for a day', () => {
  const days = list([
    goal('once', '2026-12-23'),
    goal('daily', '2026-12-23', { repeat: 'daily' }),
    goal('work', '2026-12-23', { repeat: 'weekdays' }),
    goal('rest', '2026-12-26', { repeat: 'weekends' }),
  ])
  it('come round on their own days, from the first', () => {
    expect(onDay(days, '2026-12-22')).toEqual([])
    expect(onDay(days, '2026-12-23')).toEqual(['once', 'daily', 'work'])
    expect(onDay(days, '2026-12-24')).toEqual(['daily', 'work'])
    expect(onDay(days, '2026-12-27')).toEqual(['daily', 'rest'])
    expect(onDay(days, '2027-01-01')).toEqual(['daily', 'work'])
  })
  it('start on the next day that suits', () => {
    const first = (day: string, repeat: Goal['repeat']) =>
      firstGoalDay(parseYmd(day), repeat).getDate()
    expect(first('2026-12-23', 'weekends')).toBe(26)
    expect(first('2026-12-26', 'weekdays')).toBe(28)
    expect(first('2026-12-27', 'weekdays')).toBe(28)
    expect(first('2026-12-27', 'daily')).toBe(27)
    expect(first('2026-12-21', 'biweekly')).toBe(21)
  })
  it('stop after a day, and can miss one', () => {
    const changed = list([
      goal('stopped', '2026-12-21', { repeat: 'daily', until: '2026-12-23' }),
      goal('missed', '2026-12-21', {
        repeat: 'daily',
        skipped: ['2026-12-23'],
      }),
    ])
    expect(onDay(changed, '2026-12-23')).toEqual(['stopped'])
    expect(onDay(changed, '2026-12-24')).toEqual(['missed'])
  })
  it('are put in order one day at a time', () => {
    const sorted = list(days.goals, { '2026-12-24': ['work', 'daily'] })
    expect(onDay(sorted, '2026-12-24')).toEqual(['work', 'daily'])
    expect(onDay(sorted, '2026-12-25')).toEqual(['daily', 'work'])
  })
  it('are not put out by the clocks changing', () => {
    const early = list([
      goal('daily', '2026-03-28', { repeat: 'daily' }),
      goal('rest', '2026-03-28', { repeat: 'weekends' }),
    ])
    for (const day of ['2026-03-29', '2026-10-24', '2026-10-25'])
      expect(onDay(early, day)).toEqual(['daily', 'rest'])
    expect(onDay(early, '2026-10-26')).toEqual(['daily'])
  })
})

describe('goals for a week', () => {
  const weeks = list([
    goal('once', '2026-12-21'),
    goal('weekly', '2026-12-21', { repeat: 'weekly' }),
    goal('other', '2026-12-21', { repeat: 'biweekly' }),
  ])
  it('last from Monday to Sunday', () => {
    expect(inWeek(weeks, '2026-12-20')).toEqual([])
    expect(inWeek(weeks, '2026-12-21')).toEqual(['once', 'weekly', 'other'])
    expect(inWeek(weeks, '2026-12-27')).toEqual(['once', 'weekly', 'other'])
    expect(inWeek(weeks, '2026-12-28')).toEqual(['weekly'])
  })
  it('keep to every other week over New Year, and for years', () => {
    // 2026 has 53 weeks.
    expect(inWeek(weeks, '2027-01-03')).toEqual(['weekly'])
    expect(inWeek(weeks, '2027-01-04')).toEqual(['weekly', 'other'])
    expect(inWeek(weeks, '2027-01-11')).toEqual(['weekly'])
    expect(inWeek(weeks, '2031-12-22')).toEqual(['weekly'])
    expect(inWeek(weeks, '2031-12-29')).toEqual(['weekly', 'other'])
  })
  it('are not put out by the clocks changing', () => {
    expect(inWeek(weeks, '2027-03-28')).toEqual(['weekly'])
    expect(inWeek(weeks, '2027-03-29')).toEqual(['weekly', 'other'])
    expect(inWeek(weeks, '2027-10-31')).toEqual(['weekly', 'other'])
    expect(inWeek(weeks, '2027-11-01')).toEqual(['weekly'])
  })
  it('are the same at any time of day', () => {
    const late = new Date(2027, 2, 29, 23, 59)
    const early = new Date(2027, 2, 29, 0, 1)
    for (const now of [late, early])
      expect(ids(goalsOn(weeks, mondayOf(now)))).toEqual(['weekly', 'other'])
  })
  it('stop after a week, and can miss one', () => {
    const changed = list([
      goal('stopped', '2026-12-14', { repeat: 'weekly', until: '2026-12-21' }),
      goal('missed', '2026-12-14', {
        repeat: 'weekly',
        skipped: ['2026-12-21'],
      }),
      goal('other', '2026-12-14', { repeat: 'biweekly', until: '2026-12-21' }),
    ])
    expect(inWeek(changed, '2026-12-16')).toEqual([
      'stopped',
      'missed',
      'other',
    ])
    expect(inWeek(changed, '2026-12-27')).toEqual(['stopped'])
    expect(inWeek(changed, '2026-12-28')).toEqual(['missed'])
  })
  it('are put in order one week at a time, with new ones at the end', () => {
    const sorted = list([...weeks.goals, goal('new', '2026-12-21')], {
      '2026-12-21': ['other', 'weekly', 'once'],
    })
    expect(inWeek(sorted, '2026-12-23')).toEqual([
      'other',
      'weekly',
      'once',
      'new',
    ])
    expect(inWeek(sorted, '2027-01-04')).toEqual(['weekly', 'other'])
  })
})

describe('what last week ended without', () => {
  const today = new Date(2026, 11, 23, 21, 30)
  const book = list([
    goal('last week', '2026-12-14'),
    goal('this week', '2026-12-21'),
    goal('done', '2026-12-14', { done: ['2026-12-14'] }),
    goal('comes round', '2026-12-14', { repeat: 'weekly' }),
    goal('two weeks ago', '2026-12-07'),
    goal('next week', '2026-12-28'),
  ])
  it('is offered for one week', () =>
    expect(ids(leftOver(book, today))).toEqual(['last week']))
  it('is offered from Monday, and over New Year', () => {
    const late = list([goal('late', '2026-12-28')])
    expect(leftOver(late, new Date(2027, 0, 3, 23, 59))).toEqual([])
    expect(ids(leftOver(late, new Date(2027, 0, 4)))).toEqual(['late'])
  })
  it('can be moved, to go under what is already there', () => {
    const monday = mondayOf(today)
    const moved = moveTo(book, leftOver(book, today), monday)
    expect(ids(goalsOn(moved, monday))).toEqual([
      'this week',
      'comes round',
      'last week',
    ])
    expect(leftOver(moved, today)).toEqual([])
    expect(inWeek(moved, '2026-12-14')).toEqual(['done', 'comes round'])
    expect(moved.goals).toHaveLength(book.goals.length)
    // Undo puts back the list as it was, so that must not have changed.
    expect(book.goals[0].start).toBe('2026-12-14')
  })
})

describe('keeping the book', () => {
  const rows = new Map<string, string>()
  let full = false
  beforeEach(() => {
    rows.clear()
    full = false
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => rows.get(key) ?? null,
      setItem(key: string, value: string) {
        if (full) throw new Error('QuotaExceededError')
        rows.set(key, value)
      },
    })
  })
  const days = list([goal('Stretch', '2026-12-21', { repeat: 'daily' })], {
    '2026-12-21': ['Stretch'],
  })
  const week = list([goal('Swim', '2026-12-21', { repeat: 'biweekly' })], {
    '2026-12-21': ['Swim'],
  })

  it('opens an empty one the first time', () =>
    expect(readBook('new')).toEqual({ day: list([]), week: list([]) }))
  it('opens one from before there were weeks, as it was', () => {
    rows.set('old', JSON.stringify(days))
    expect(readBook('old')).toEqual({ day: days, week: list([]) })
  })
  it('can still be opened and written in by an older copy of the app', () => {
    writeBook('book', { day: days, week })
    const older = JSON.parse(rows.get('book')!)
    expect(older).toMatchObject(days)
    const goals = [...older.goals, goal('Read', '2026-12-22')]
    rows.set('book', JSON.stringify({ ...older, goals }))
    expect(readBook('book')).toEqual({ day: { ...days, goals }, week })
  })
  it('says when it can’t be read, or there is no room to save it', () => {
    for (const bad of [
      '{',
      'null',
      '{"goals":[]}',
      JSON.stringify({ ...days, week: {} }),
    ]) {
      rows.set('bad', bad)
      expect(readBook('bad')).toBeNull()
    }
    full = true
    expect(writeBook('book', { day: days, week })).toBe(false)
    expect(rows.has('book')).toBe(false)
  })
})
