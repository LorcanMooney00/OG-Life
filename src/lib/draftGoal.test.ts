import { describe, expect, it } from 'vitest'
import { parseYmd } from './date'
import { goalFromDraft, withOther } from './draftGoal'
import { goalsOn, type Goal } from './goals'

// Thursday 24 December 2026, late in the evening.
const today = new Date(2026, 11, 24, 23, 30)
const make = (
  draft: Parameters<typeof goalFromDraft>[0],
  kind: Goal['kind'] = 'day',
  date = today,
) => goalFromDraft(draft, { kind, date, creator: 'me', shared: false })
const starts = (...from: Parameters<typeof make>) => {
  const { goal, otherStart } = make(...from)
  return [goal.kind, goal.start, otherStart]
}
const tuesday = '2026-12-29'
const next = '2027-01-05'

describe('the first day of a goal on its line', () => {
  const text = 'Bins'

  it('is on the open page until another day is picked', () => {
    expect(starts({ text })).toEqual(['day', '2026-12-24', undefined])
    const weekly = { text, choice: 'weekly' } as const
    expect(starts(weekly)).toEqual(['day', '2026-12-24', undefined])
    expect(starts({ ...weekly, weekday: 1 })).toEqual([
      'day',
      tuesday,
      undefined,
    ])
  })

  it('is in one week or the other when it comes every other week', () => {
    const bins = { text, choice: 'biweekly' } as const
    expect(starts(bins)).toEqual(['day', '2026-12-24', '2026-12-31'])
    const picked = { ...bins, weekday: 1 }
    expect(starts({ ...picked, start: tuesday })).toEqual([
      'day',
      tuesday,
      next,
    ])
    expect(starts({ ...picked, start: next })).toEqual(['day', next, tuesday])
  })

  it('is the other day that was offered, whatever the page or the words', () => {
    for (let day = 1; day < 15; day++)
      for (const text of [
        'Rent',
        'Rent every other Sunday',
        'Rent on the 15th',
      ])
        for (const weekday of [undefined, 0, 3, 6]) {
          const rent = { text, choice: 'biweekly', weekday } as const
          const date = new Date(2026, 11, day)
          const { goal, otherStart } = make(rent, 'day', date)
          expect(starts({ ...rent, start: otherStart }, 'day', date)).toEqual([
            'day',
            otherStart,
            goal.start,
          ])
        }
  })

  it('keeps to its own weeks when the line is finished days later', () => {
    const finish = (start: string, date: string) =>
      starts(
        { text, choice: 'biweekly', weekday: 1, start },
        'day',
        parseYmd(date),
      )
    expect(finish(tuesday, '2026-12-30')).toEqual(['day', '2027-01-12', next])
    expect(finish(next, '2026-12-30')).toEqual(['day', next, '2027-01-12'])
    // The other week that was offered, without a day of its own.
    const offered = { text, choice: 'biweekly', start: '2026-12-31' } as const
    expect(starts(offered, 'day', parseYmd('2026-12-25'))).toEqual([
      'day',
      '2026-12-31',
      '2027-01-07',
    ])
    // The clocks go forward in between.
    expect(finish('2027-03-23', '2027-03-31')).toEqual([
      'day',
      '2027-04-06',
      '2027-04-13',
    ])
  })

  it('is what the words say, unless another is picked by hand', () => {
    const said = { text: 'Bins every other Tuesday' }
    expect(starts(said)).toEqual(['day', tuesday, next])
    expect(starts({ ...said, start: next })).toEqual(['day', next, tuesday])
    // In the week of 5 January, also when the day is written differently.
    const thursday = { text: 'Bins every other Thursday', start: next }
    expect(starts(thursday)).toEqual(['day', '2026-12-24', '2026-12-31'])
    const friday = { ...said, weekday: 4 }
    expect(make(friday).goal).toMatchObject({
      title: 'Bins',
      start: '2026-12-25',
    })
    // The same from the line for the week, as they name a day.
    expect(starts(said, 'week')).toEqual(['day', tuesday, next])
  })

  it('is the first of the month on the line for the month', () => {
    const on = (text: string, date = today) => {
      const { goal } = make({ text }, 'month', date)
      return [goal.title, goal.kind, goal.start, goal.repeat]
    }
    const first = '2026-12-01'
    expect(on('Attic')).toEqual(['Attic', 'month', first, 'once'])
    const sheets = 'Sheets every month'
    expect(on(sheets)).toEqual(['Sheets', 'month', first, 'monthly'])
    const march = parseYmd('2027-03-31')
    expect(on('Attic', march)).toEqual(['Attic', 'month', '2027-03-01', 'once'])
    // What comes more often than that is for a shorter time.
    const monday = '2026-12-21'
    expect(on('Hoover every week')).toEqual([
      'Hoover',
      'week',
      monday,
      'weekly',
    ])
    const thursday = '2026-12-24'
    expect(on('Swim every day')).toEqual(['Swim', 'day', thursday, 'daily'])
    expect(on('Bins every Tuesday')).toEqual(['Bins', 'day', tuesday, 'weekly'])
  })

  it('forgets a day that was picked for another rhythm', () => {
    const picked = { text, weekday: 1, start: tuesday }
    expect(starts(picked)[1]).toBe('2026-12-24')
    expect(starts({ ...picked, choice: 'monthly' })[1]).toBe('2026-12-24')
    expect(starts({ ...picked, choice: 'biweekly' }, 'week')).toEqual([
      'week',
      '2026-12-21',
      undefined,
    ])
  })
})

describe('two that take turns', () => {
  const bins = {
    text: 'General waste',
    choice: 'biweekly',
    weekday: 1,
  } as const
  const both = (start: string) => {
    const { goal, otherStart } = make({ ...bins, start })
    return withOther(goal, ' Compost and recycling ', otherStart)
  }
  const on = (goals: Goal[], days: string[]) =>
    days.map((day) =>
      goalsOn(goals, 'day', parseYmd(day)).map(({ title }) => title),
    )
  const tuesdays = [tuesday, next, '2027-01-12', '2027-01-19']
  const waste = ['General waste']
  const compost = ['Compost and recycling']

  it('are on every such day between them, and never on the same one', () => {
    expect(on(both(tuesday), tuesdays)).toEqual([
      waste,
      compost,
      waste,
      compost,
    ])
    expect(on(both(next), tuesdays)).toEqual([compost, waste, compost, waste])
  })

  it('come in the order of their first days, to turn to the first', () => {
    expect(both(tuesday).map(({ start }) => start)).toEqual([tuesday, next])
    expect(both(next).map(({ start }) => start)).toEqual([tuesday, next])
  })

  it('are seen by the same people', () => {
    const { goal } = make({ ...bins, start: tuesday })
    const [, other] = withOther({ ...goal, shared: true }, 'Compost', next)
    expect(other).toMatchObject({ shared: true, creator: 'me' })
  })

  it('are one goal while nothing is written for the other weeks', () => {
    const { goal, otherStart } = make(bins)
    expect(withOther(goal, '  ', otherStart)).toEqual([goal])
    expect(withOther(goal, undefined, otherStart)).toEqual([goal])
    const weekly = make({ ...bins, choice: 'weekly' })
    expect(withOther(weekly.goal, 'Compost', weekly.otherStart)).toEqual([
      weekly.goal,
    ])
  })
})
