import { describe, expect, it } from 'vitest'
import type { CalendarEvent } from '../types'
import {
  collectOccurrencesInRange,
  occurrenceNear,
} from './calendarOccurrences'
import { weekNumber } from './calendarGrid'
import { parseYmd, toYmd } from './date'
import { newEvent } from './newEvent'
import {
  countDone,
  endSeries,
  forAnyDay,
  leftOver,
  moveToWeek,
  weekDates,
  weekLabel,
  weekName,
  weekOf,
  weekPlans,
  weeksAround,
  whichWeek,
} from './weekPlans'

const plan = (id: string, changes: Partial<CalendarEvent> = {}) =>
  newEvent({
    id,
    title: id,
    eventDate: '2026-12-21',
    forWeek: true,
    ...changes,
  })
const names = (events: CalendarEvent[], day: string) =>
  weekPlans(events, parseYmd(day)).map((o) => o.event.id)

describe('plans for a week', () => {
  it('runs from Monday to Sunday, whichever day is asked about', () => {
    const car = plan('car')
    expect(names([car], '2026-12-20')).toEqual([])
    expect(names([car], '2026-12-21')).toEqual(['car'])
    expect(names([car], '2026-12-27')).toEqual(['car'])
    expect(names([car], '2026-12-28')).toEqual([])
  })
  it('keeps the days either side of New Year in one week', () => {
    const list = [plan('january', { eventDate: '2026-12-28' })]
    expect(names(list, '2026-12-31')).toEqual(['january'])
    expect(names(list, '2027-01-03')).toEqual(['january'])
    expect(names(list, '2027-01-04')).toEqual([])
  })
  it('counts any date in the week, once', () => {
    expect(
      names([plan('a', { eventDate: '2026-12-24' })], '2026-12-21'),
    ).toEqual(['a'])
    expect(names([plan('b', { recurrence: 'daily' })], '2026-12-23')).toEqual([
      'b',
    ])
  })
  it('comes round every week or every other week, until it ends', () => {
    const list = [
      plan('plants', { recurrence: 'weekly' }),
      plan('bins', { recurrence: 'biweekly' }),
      plan('course', { recurrence: 'weekly', recurrenceEndDate: '2026-12-28' }),
    ]
    expect(names(list, '2026-12-14')).toEqual([])
    expect(names(list, '2026-12-23')).toEqual(['plants', 'bins', 'course'])
    expect(names(list, '2026-12-30')).toEqual(['plants', 'course'])
    expect(names(list, '2027-01-06')).toEqual(['plants', 'bins'])
    // Over the change to summer time.
    expect(names(list, '2027-03-28')).toEqual(['plants'])
    expect(names(list, '2027-03-29')).toEqual(['plants', 'bins'])
  })
  it('lists them in the order they were written', () =>
    expect(
      names(
        [
          plan('second', { createdAt: '2026-12-21T10:00:00Z' }),
          plan('first', { createdAt: '2026-12-21T09:00:00Z' }),
        ],
        '2026-12-21',
      ),
    ).toEqual(['first', 'second']))
  it('never appears on a day, and never takes in what does', () => {
    const list = [plan('car'), plan('dentist', { forWeek: false })]
    const monday = parseYmd('2026-12-21')
    expect(names(list, '2026-12-21')).toEqual(['car'])
    expect(
      collectOccurrencesInRange(list, monday, monday).map((o) => o.event.id),
    ).toEqual(['dentist'])
  })
})

describe('counting what is done', () => {
  const list = [
    plan('car'),
    plan('stamps'),
    plan('plants', { recurrence: 'weekly' }),
  ]
  it('goes by the week for whatever comes round again', () => {
    const ticks = new Set(['car', 'plants:2026-12-21'])
    const done = (day: string) =>
      countDone(weekPlans(list, parseYmd(day)), ticks)
    expect(done('2026-12-23')).toBe(2)
    expect(done('2026-12-30')).toBe(0)
  })
})

describe('making something wait for any day of its week', () => {
  const dinner = newEvent({
    id: 'dinner',
    title: 'Dinner',
    notes: 'Bring wine',
    eventDate: '2027-01-01',
    eventTime: '19:00',
    endTime: '21:00',
    assignedTo: 'sam',
  })
  it('keeps its week and drops its day and times', () => {
    expect(forAnyDay(dinner)).toEqual({
      ...dinner,
      forWeek: true,
      eventDate: '2026-12-28',
      eventTime: null,
      endTime: null,
    })
  })
  it('keeps a repeat only if it comes round by the week', () => {
    const repeat = (recurrence: CalendarEvent['recurrence']) => {
      const { isAnniversary, ...event } = forAnyDay({
        ...dinner,
        recurrence,
        recurrenceEndDate: '2027-03-01',
        isAnniversary: recurrence === 'yearly',
      })
      expect(isAnniversary).toBe(false)
      return [event.recurrence, event.recurrenceEndDate]
    }
    for (const kept of ['weekly', 'biweekly', 'every4weeks'] as const)
      expect(repeat(kept)).toEqual([kept, '2027-03-01'])
    for (const dropped of ['none', 'daily', 'monthly', 'yearly'] as const)
      expect(repeat(dropped)).toEqual(['none', null])
  })
  it('finds the Monday, and leaves an unfinished date alone', () => {
    expect(weekOf('2026-12-27')).toBe('2026-12-21')
    expect(weekOf('2026-12-28')).toBe('2026-12-28')
    expect(weekOf('2027-01-03')).toBe('2026-12-28')
    expect(weekOf('')).toBe('')
  })
})

describe('stopping something that repeats', () => {
  const plants = plan('plants', {
    eventDate: '2026-11-30',
    recurrence: 'weekly',
  })
  const never = { recurrence: 'none', recurrenceEndDate: null } as const
  it('keeps the weeks it has been in, and this one', () => {
    const ended = endSeries(plants, { ...plants, ...never }, '2026-12-23')
    expect(ended).toEqual({ ...plants, recurrenceEndDate: '2026-12-27' })
    for (const day of ['2026-11-30', '2026-12-14', '2026-12-27'])
      expect(names([ended], day)).toEqual(['plants'])
    expect(names([ended], '2026-12-28')).toEqual([])
  })
  it('ends on the day itself for something with a day', () => {
    const yoga = { ...plants, forWeek: false, eventDate: '2026-12-03' }
    const ended = endSeries(yoga, { ...yoga, ...never }, '2026-12-24')
    expect(ended).toEqual({ ...yoga, recurrenceEndDate: '2026-12-24' })
  })
  it('happens just once if it has only just started, or was moved', () => {
    const once = { ...plants, ...never }
    expect(endSeries(plants, once, '2026-12-02')).toBe(once)
    const moved = { ...once, eventDate: '2027-01-04' }
    expect(endSeries(plants, moved, '2026-12-23')).toBe(moved)
  })
  it('leaves everything else alone', () => {
    const renamed = { ...plants, title: 'Water the herbs' }
    expect(endSeries(plants, renamed, '2026-12-23')).toBe(renamed)
  })
})

describe('following one day of a changed plan', () => {
  const after = (
    before: Partial<CalendarEvent>,
    changes: Partial<CalendarEvent>,
    ymd: string,
  ) => {
    return occurrenceNear({ ...plan('a', before), ...changes }, ymd)
  }
  it('stays put when the day has not changed', () => {
    const monday = '2026-12-21'
    expect(after({}, { recurrence: 'weekly' }, monday)).toBe(monday)
    const series = { recurrence: 'weekly', eventDate: '2026-11-30' } as const
    expect(after(series, { title: 'b' }, monday)).toBe(monday)
  })
  it('moves with the first one of a series', () => {
    const series = { recurrence: 'weekly', eventDate: '2027-03-04' } as const
    const next = after(series, { eventDate: '2027-03-05' }, '2027-04-01')
    expect(next).toBe('2027-04-02')
  })
  it('stays put when only the first one was corrected', () => {
    const born = { recurrence: 'yearly', eventDate: '2019-12-23' } as const
    const year = after(born, { eventDate: '2018-12-23' }, '2026-12-23')
    expect(year).toBe('2026-12-23')
  })
  it('goes to a new start, and no further', () => {
    const bins = { recurrence: 'weekly', eventDate: '2026-11-04' } as const
    const soon = after(bins, { eventDate: '2027-01-06' }, '2026-12-23')
    expect(soon).toBe('2027-01-06')
    const late = after(bins, { eventDate: '2029-01-06' }, '2026-12-23')
    expect(late).toBe('2029-01-06')
  })
  it('goes to the next one when the open week no longer has it', () => {
    const plants = { recurrence: 'weekly', eventDate: '2026-11-30' } as const
    const next = after(plants, { recurrence: 'biweekly' }, '2026-12-21')
    expect(next).toBe('2026-12-28')
  })
  it('stays put when there is nothing left to go to', () => {
    const yoga = { recurrence: 'weekly', eventDate: '2026-11-04' } as const
    const over = after(yoga, { recurrenceEndDate: '2026-12-10' }, '2026-12-23')
    expect(over).toBe('2026-12-23')
  })
  it('finds a to-do from any day of its week', () => {
    const plants = { recurrence: 'weekly', eventDate: '2026-11-30' } as const
    expect(after(plants, {}, '2026-12-23')).toBe('2026-12-21')
  })
  it('goes to the only day that is left', () =>
    expect(after({}, { eventDate: '2026-12-24' }, '2026-12-21')).toBe(
      '2026-12-24',
    ))
})

describe('what is left over', () => {
  const today = parseYmd('2026-12-23')
  it('offers what was never ticked, from last week alone', () => {
    const list = [
      plan('this week'),
      plan('last week', { eventDate: '2026-12-14' }),
      plan('ticked', { eventDate: '2026-12-14' }),
      plan('comes round', { eventDate: '2026-12-14', recurrence: 'weekly' }),
      plan('a day', { eventDate: '2026-12-14', forWeek: false }),
      plan('two weeks ago', { eventDate: '2026-12-07' }),
    ]
    expect(leftOver(list, today, new Set(['ticked'])).map((e) => e.id)).toEqual(
      ['last week'],
    )
  })
  it('moves to the Monday and keeps everything else', () => {
    const late = plan('late', { eventDate: '2026-12-14', notes: 'In the shed' })
    expect(moveToWeek([late], today)).toEqual([
      { ...late, eventDate: '2026-12-21' },
    ])
  })
})

describe('naming a week', () => {
  const name = (day: string, today: string) =>
    weekName(parseYmd(day), parseYmd(today))
  it('says it the way a person would', () => {
    expect(name('2026-12-27', '2026-12-21')).toBe('this week')
    expect(name('2026-12-28', '2026-12-27')).toBe('next week')
    expect(name('2026-12-20', '2026-12-21')).toBe('last week')
    expect(name('2027-01-20', '2026-12-23')).toBe('week 3')
  })
  it('is not put out by the clocks changing', () => {
    expect(name('2027-03-29', '2027-03-28')).toBe('next week')
    expect(name('2026-10-25', '2026-10-26')).toBe('last week')
  })
  it('has no number where a sentence would not', () => {
    const which = (day: string) =>
      whichWeek(parseYmd(day), parseYmd('2026-12-23'))
    expect(which('2026-12-27')).toBe('this week')
    expect(which('2026-12-28')).toBe('next week')
    expect(which('2026-12-20')).toBe('last week')
    expect(which('2027-01-20')).toBe('that week')
    expect(which('2026-12-01')).toBe('that week')
  })
  it('gives its dates, without the years either side of New Year', () => {
    const month = (n: number, style: 'long' | 'short' = 'long') =>
      new Date(2026, n, 1).toLocaleDateString(undefined, { month: style })
    const christmas = weekDates(parseYmd('2026-12-23'))
    expect(christmas).toMatch(/21.*27/)
    expect(christmas.split(month(11))).toHaveLength(2)
    expect(weekDates(parseYmd('2026-09-01'), 'short')).toContain(
      month(8, 'short'),
    )
    const newYear = weekDates(parseYmd('2027-01-01'))
    expect(newYear).toMatch(/28.* – .*3/)
    expect(newYear).toContain(month(11))
    expect(newYear).toContain(month(0))
    expect(newYear).not.toMatch(/20\d\d/)
    expect(weekLabel(parseYmd('2027-01-01'))).toMatch(/^the week of .*28/)
  })
  it('numbers weeks as a diary does', () => {
    expect(weekNumber(parseYmd('2026-12-31'))).toBe(53)
    expect(weekNumber(parseYmd('2027-01-03'))).toBe(53)
    expect(weekNumber(parseYmd('2027-01-04'))).toBe(1)
  })
})

describe('the weeks to choose from', () => {
  const weeks = (open: string, today = '2026-12-23') =>
    weeksAround(parseYmd(open), parseYmd(today)).map(toYmd)
  const usual = [
    '2026-12-14',
    '2026-12-21',
    '2026-12-28',
    '2027-01-04',
    '2027-01-11',
    '2027-01-18',
  ]
  it('starts with last week, and stays put while one of them is open', () => {
    for (const open of ['2026-12-14', '2026-12-23', '2027-01-24'])
      expect(weeks(open)).toEqual(usual)
  })
  it('moves so that a week further off is second', () => {
    expect(weeks('2027-01-25')[0]).toBe('2027-01-18')
    expect(weeks('2027-01-25')[5]).toBe('2027-02-22')
    expect(weeks('2026-12-13').slice(0, 2)).toEqual([
      '2026-11-30',
      '2026-12-07',
    ])
  })
  it('changes with the week, at midnight on Sunday', () => {
    const at = (today: Date) => toYmd(weeksAround(today, today)[0])
    expect(at(new Date(2026, 11, 27, 23, 59))).toBe('2026-12-14')
    expect(at(new Date(2026, 11, 28, 0, 1))).toBe('2026-12-21')
  })
  it('is not put out by the clocks changing', () => {
    expect(weeks('2027-03-28', '2027-03-24')).toEqual([
      '2027-03-15',
      '2027-03-22',
      '2027-03-29',
      '2027-04-05',
      '2027-04-12',
      '2027-04-19',
    ])
    expect(weeks('2026-10-26', '2026-10-25')[2]).toBe('2026-10-26')
  })
})
