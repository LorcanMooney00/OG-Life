import { describe, expect, it } from 'vitest'
import { addDays, parseYmd, toYmd } from './date'
import {
  aimsOn,
  comingUp,
  dayToShow,
  endBefore,
  firstDay,
  goalsOn,
  inOrder,
  isDone,
  isOn,
  leftOver,
  newGoal,
  pageOf,
  putDown,
  rhythms,
  tick,
  without,
  type Goal,
  type Rhythm,
} from './goals'

const today = new Date(2026, 11, 24, 10, 10)
let position = 0
const day = (title: string, start: string, changes: Partial<Goal> = {}) =>
  newGoal({
    id: title,
    title,
    creator: 'me',
    kind: 'day',
    start,
    position: position++,
    ...changes,
  })
const week = (title: string, start: string, changes: Partial<Goal> = {}) =>
  day(title, start, { kind: 'week', ...changes })
const aim = (title: string, done: string[] = []) =>
  day(title, '2026-09-01', { kind: 'aim', done })

const names = (goals: Goal[]) => goals.map(({ title }) => title)
const onDay = (goals: Goal[], ymd: string) =>
  names(goalsOn(goals, 'day', parseYmd(ymd)))
/** Any day will do, as it does when a page is turned. */
const inWeek = (goals: Goal[], ymd: string) =>
  names(goalsOn(goals, 'week', parseYmd(ymd)))
const coming = (goals: Goal[], date = today) =>
  comingUp(goals, date).map(({ goal, date }) => [goal.title, toYmd(date)])

/** The first few pages it is on from a day, as months and days. */
function pages(goal: Goal, from: string, count: number) {
  const found = new Set<string>()
  for (let i = 0; i < 400 && found.size < count; i++) {
    const date = addDays(parseYmd(from), i)
    if (isOn(goal, date)) found.add(pageOf(goal.kind, date).slice(5))
  }
  return [...found].join(' ')
}

describe('the day to turn to for a goal', () => {
  const turn = (goal: Goal, open = '2026-12-26') =>
    toYmd(dayToShow(goal, parseYmd(open), today))

  it('is the open one if it is there', () => {
    const daily = day('Read', '2026-12-01', { repeat: 'daily' })
    const aim = day('Run', '2026-10-01', { kind: 'aim' })
    for (const goal of [daily, aim])
      expect(turn(goal, '2026-12-28')).toBe('2026-12-28')
  })

  it('is its first day if that is not over', () => {
    expect(turn(day('Swim', '2026-12-24', { repeat: 'weekly' }))).toBe(
      '2026-12-24',
    )
    expect(turn(day('Dentist', '2027-03-04'))).toBe('2027-03-04')
    const thisWeek = day('Hoover', '2026-12-21', { kind: 'week' })
    expect(turn(thisWeek, '2027-01-05')).toBe('2026-12-24')
  })

  it('is the next one, and never weeks back while there is one', () => {
    const start = '2026-12-01'
    expect(turn(day('Bins', start, { repeat: 'biweekly' }))).toBe('2026-12-29')
    expect(turn(day('Rent', start, { repeat: 'monthly' }))).toBe('2027-01-01')
    expect(turn(day('Parcel', '2026-12-22'))).toBe('2026-12-22')
  })
})

describe('goals for a day', () => {
  const days = [
    day('once', '2026-12-23'),
    day('daily', '2026-12-23', { repeat: 'daily' }),
    day('work', '2026-12-23', { repeat: 'weekdays' }),
    day('rest', '2026-12-26', { repeat: 'weekends' }),
  ]
  it('come round on their own days, from the first', () => {
    expect(onDay(days, '2026-12-22')).toEqual([])
    expect(onDay(days, '2026-12-23')).toEqual(['once', 'daily', 'work'])
    expect(onDay(days, '2026-12-24')).toEqual(['daily', 'work'])
    expect(onDay(days, '2026-12-27')).toEqual(['daily', 'rest'])
    expect(onDay(days, '2027-01-01')).toEqual(['daily', 'work'])
  })
  it.each<[Rhythm, string, string, string]>([
    ['weekly', '2026-12-22', '2026-12-01', '12-22 12-29 01-05 01-12'],
    ['biweekly', '2026-12-15', '2026-12-01', '12-15 12-29 01-12 01-26'],
    ['biweekly', '2020-01-07', '2026-12-20', '12-29 01-12 01-26'],
    ['monthly', '2026-12-31', '2026-12-01', '12-31 01-31 02-28 03-31 04-30'],
    ['monthly', '2028-02-29', '2028-02-01', '02-29 03-29 04-29'],
    ['monthly', '2028-02-29', '2029-01-01', '01-29 02-28 03-29'],
    ['monthly', '2026-12-29', '2028-01-01', '01-29 02-29 03-29'],
  ])('come %s from %s, seen from %s, on %s', (repeat, start, from, on) =>
    expect(
      pages(day('it', start, { repeat }), from, on.split(' ').length),
    ).toBe(on),
  )
  it('are not put out by the clocks changing', () => {
    const early = [
      day('daily', '2026-03-28', { repeat: 'daily' }),
      day('rest', '2026-03-28', { repeat: 'weekends' }),
      day('weekly', '2026-03-22', { repeat: 'weekly' }),
      day('other', '2026-03-15', { repeat: 'biweekly' }),
    ]
    expect(onDay(early, '2026-03-28')).toEqual(['daily', 'rest'])
    for (const sunday of ['2026-03-29', '2026-10-25'])
      expect(onDay(early, sunday)).toEqual(['daily', 'rest', 'weekly', 'other'])
    expect(onDay(early, '2026-10-26')).toEqual(['daily'])
  })
  it('start on the next day that suits', () => {
    const first = (ymd: string, repeat: Rhythm) =>
      firstDay(parseYmd(ymd), repeat).getDate()
    expect(first('2026-12-23', 'weekends')).toBe(26)
    expect(first('2026-12-26', 'weekdays')).toBe(28)
    expect(first('2026-12-27', 'weekdays')).toBe(28)
    expect(first('2026-12-27', 'weekends')).toBe(27)
    expect(first('2026-12-27', 'daily')).toBe(27)
    expect(first('2026-12-22', 'biweekly')).toBe(22)
  })
})

describe('goals for a week', () => {
  const weeks = [
    week('once', '2026-12-21'),
    week('weekly', '2026-12-21', { repeat: 'weekly' }),
    week('other', '2026-12-21', { repeat: 'biweekly' }),
  ]
  it('last from Monday to Sunday, at any time of day', () => {
    expect(inWeek(weeks, '2026-12-20')).toEqual([])
    expect(inWeek(weeks, '2026-12-21')).toEqual(['once', 'weekly', 'other'])
    const sunday = new Date(2026, 11, 27, 23, 59)
    expect(names(goalsOn(weeks, 'week', sunday))).toEqual(names(weeks))
    expect(inWeek(weeks, '2026-12-28')).toEqual(['weekly'])
  })
  it('keep to every other week over New Year, the clocks, and for years', () => {
    // 2026 has 53 weeks.
    for (const on of ['2027-01-04', '2027-03-29', '2027-10-31', '2031-12-29'])
      expect(inWeek(weeks, on)).toEqual(['weekly', 'other'])
    for (const off of ['2027-01-03', '2027-03-28', '2027-11-01', '2031-12-22'])
      expect(inWeek(weeks, off)).toEqual(['weekly'])
  })
  it.each([
    ['2026-12-21', '12-21 01-18 02-15 03-15 04-19'],
    ['2026-08-31', '08-31 09-28 10-26 11-30 12-28 01-25 02-22 03-29'],
  ])('come every month in the week with the date of %s', (start, on) =>
    expect(
      pages(
        week('it', start, { repeat: 'monthly' }),
        start,
        on.split(' ').length,
      ),
    ).toBe(on),
  )
})

describe('goals for a month', () => {
  const month = (title: string, start: string, changes: Partial<Goal> = {}) =>
    day(title, start, { kind: 'month', ...changes })
  const inMonth = (goals: Goal[], ymd: string) =>
    names(goalsOn(goals, 'month', parseYmd(ymd)))
  const sheets = month('sheets', '2026-12-01', { repeat: 'monthly' })
  const attic = month('attic', '2026-12-01')

  it('last from the first day of the month to its last', () => {
    const book = [sheets, attic]
    expect(inMonth(book, '2026-11-30')).toEqual([])
    expect(inMonth(book, '2026-12-01')).toEqual(['sheets', 'attic'])
    expect(inMonth(book, '2026-12-31')).toEqual(['sheets', 'attic'])
    expect(inMonth(book, '2027-02-28')).toEqual(['sheets'])
    expect(pages(sheets, '2026-12-24', 4)).toBe('12-01 01-01 02-01 03-01')
    const ends = { ...sheets, until: '2027-02-14' }
    expect(pages(ends, '2026-12-24', 9)).toBe('12-01 01-01 02-01')
  })

  it('are ticked once for all of it', () => {
    const done = tick(sheets, pageOf('month', today))
    expect(isDone(done, '2026-12-01')).toBe(true)
    expect(isDone(done, '2027-01-01')).toBe(false)
  })

  it('come up with the first day of the next month they are in', () => {
    expect(coming([sheets, attic])).toEqual([])
    expect(coming([sheets], parseYmd('2026-10-31'))).toEqual([
      ['sheets', '2026-12-01'],
    ])
    const skipped = ['2026-12-01', '2027-01-01', '2027-02-01']
    expect(coming([{ ...sheets, skipped }])).toEqual([['sheets', '2027-03-01']])
  })

  it('are offered the month after, if they were for once and not done', () => {
    const left = (now: string) =>
      names(leftOver([sheets, attic], 'month', parseYmd(now)))
    expect(left('2026-12-31')).toEqual([])
    expect(left('2027-01-01')).toEqual(['attic'])
    expect(left('2027-01-31')).toEqual(['attic'])
    expect(left('2027-02-01')).toEqual([])
  })
})

describe('changing one that repeats', () => {
  const daily = day('it', '2026-12-21', {
    repeat: 'daily',
    done: ['2026-12-22', '2026-12-23'],
  })
  const weekly = week('it', '2026-12-14', { repeat: 'weekly' })
  it('leaves it out of one page, with its tick there', () => {
    const changed = without(daily, '2026-12-23')
    expect(onDay([changed], '2026-12-22')).toEqual(['it'])
    expect(onDay([changed], '2026-12-23')).toEqual([])
    expect(onDay([changed], '2026-12-24')).toEqual(['it'])
    expect(changed.done).toEqual(['2026-12-22'])
    expect(pages(without(weekly, '2026-12-21'), '2026-12-14', 2)).toBe(
      '12-14 12-28',
    )
  })
  it('ends it before a page, and keeps what was done', () => {
    const ended = endBefore(daily, '2026-12-23')!
    expect(onDay([ended], '2026-12-22')).toEqual(['it'])
    expect(onDay([ended], '2026-12-23')).toEqual([])
    expect(ended.done).toEqual(daily.done)
    const week = endBefore(weekly, '2026-12-28')!
    expect(inWeek([week], '2026-12-27')).toEqual(['it'])
    expect(inWeek([week], '2026-12-28')).toEqual([])
  })
  it.each<[string, Goal, string]>([
    ['its first page', daily, '2026-12-21'],
    [
      'its first page that wasn’t left out',
      without(daily, '2026-12-21'),
      '2026-12-22',
    ],
    ['its only page', day('it', '2026-12-24'), '2026-12-24'],
    ['any page, as an aim has none', aim('it'), '2026-12-24'],
  ])('leaves nothing of it before %s', (_, goal, page) =>
    expect(endBefore(goal, page)).toBeNull(),
  )
})

describe('ticking', () => {
  it('is for one page of what repeats', () => {
    const daily = day('it', '2026-12-21', { repeat: 'daily' })
    const twice = tick(tick(daily, '2026-12-22'), '2026-12-23')
    expect(isDone(twice, '2026-12-22')).toBe(true)
    expect(isDone(twice, '2026-12-24')).toBe(false)
    expect(tick(twice, '2026-12-22').done).toEqual(['2026-12-23'])
    // Undo puts back the goal as it was, so that must not have changed.
    expect(daily.done).toEqual([])
  })
  it('is once for what comes once, whichever day that was', () => {
    const run = tick(aim('it'), '2026-12-22')
    expect(isDone(run, '2026-12-24')).toBe(true)
    expect(tick(run, '2026-12-24').done).toEqual([])
  })
})

it('keeps an aim in sight on the day it was reached, and until then', () => {
  const aims = [
    aim('open'),
    aim('reached today', ['2026-12-24']),
    aim('reached', ['2026-12-23']),
    tick(aim('taken back', ['2026-12-23']), '2026-12-24'),
    day('no aim', '2026-12-24'),
  ]
  const { open, reached } = aimsOn(aims, today)
  expect(names(open)).toEqual(['open', 'reached today', 'taken back'])
  expect(names(reached)).toEqual(['reached'])
})

describe('what is coming up', () => {
  it('is what is not on the page, each the next time it comes', () => {
    expect(
      coming([
        day('far off', '2031-02-03'),
        day('left out today', '2026-12-01', {
          repeat: 'daily',
          skipped: ['2026-12-24'],
        }),
        week('any day', '2026-12-14', { repeat: 'biweekly' }),
        day('bins', '2026-12-15', { repeat: 'biweekly' }),
        day('rent', '2026-08-31', { repeat: 'monthly' }),
        day('on the page', '2026-12-01', { repeat: 'daily' }),
        week('on the page too', '2026-12-21'),
        aim('aim'),
      ]),
    ).toEqual([
      ['left out today', '2026-12-25'],
      ['any day', '2026-12-28'],
      ['bins', '2026-12-29'],
      ['rent', '2026-12-31'],
      ['far off', '2031-02-03'],
    ])
  })
  it('leaves out what is over', () =>
    expect(
      coming([
        day('once', '2026-12-23'),
        week('last week', '2026-12-14'),
        day('ended', '2026-12-01', { repeat: 'weekly', until: '2026-12-28' }),
        day('left out', '2026-12-28', { skipped: ['2026-12-28'] }),
        day('never', '2026-12-28', { repeat: 'daily', until: '2026-12-01' }),
      ]),
    ).toEqual([]))
  it('finds what was left out many times in a row', () => {
    let rent = day('rent', '2026-01-01', { repeat: 'monthly' })
    for (const month of ['01', '02', '03', '04', '05', '06'])
      rent = without(rent, `2027-${month}-01`)
    expect(coming([rent])).toEqual([['rent', '2027-07-01']])
  })
})

it('offers what last week ended without, from Monday to Sunday', () => {
  const book = [
    week('last week', '2026-12-14'),
    week('this week', '2026-12-21'),
    week('done', '2026-12-14', { done: ['2026-12-14'] }),
    week('left out', '2026-12-14', { skipped: ['2026-12-14'] }),
    week('comes round', '2026-12-14', { repeat: 'weekly' }),
    week('two weeks ago', '2026-12-07'),
    day('for a day', '2026-12-14'),
  ]
  const offered = (now: Date) => names(leftOver(book, 'week', now))
  expect(offered(new Date(2026, 11, 21))).toEqual(['last week'])
  expect(offered(new Date(2026, 11, 27, 23, 59))).toEqual(['last week'])
  expect(offered(new Date(2026, 11, 28))).toEqual(['this week'])
})

describe('the order', () => {
  it('is the same on every phone, also for two in the same place', () => {
    const [a, b, c] = ['a', 'b', 'c'].map((id) =>
      day(id, '2026-12-24', { position: id === 'c' ? 1 : 2 }),
    )
    for (const goals of [
      [a, b, c],
      [b, a, c],
      [c, b, a],
    ])
      expect(names(inOrder(goals))).toEqual(['c', 'a', 'b'])
  })
  it('moves only the goal that is put down, while there is room', () => {
    const [a, b, c] = ['a', 'b', 'c'].map((id, i) =>
      day(id, '2026-12-24', { position: i * 1000 }),
    )
    expect(putDown([c, a, b], 0)).toEqual([{ ...c, position: -1000 }, a, b])
    expect(putDown([a, c, b], 1)).toEqual([a, { ...c, position: 500 }, b])
    expect(putDown([b, c, a], 2)).toEqual([b, c, { ...a, position: 3000 }])
  })
  it('keeps it there however often, also between two in the same place', () => {
    let list = ['a', 'b', 'c', 'd'].map((id) =>
      day(id, '2026-12-24', { position: Date.now() }),
    )
    for (let i = 0; i < 100; i++) {
      const wanted = [list[0], list[3], list[1], list[2]]
      list = putDown(wanted, 1)
      expect(names(inOrder(list))).toEqual(names(wanted))
    }
  })
})

it('is quick with a thousand goals, however odd their dates', () => {
  const repeats = Object.keys(rhythms) as Rhythm[]
  const starts = ['1970-01-01', '2026-12-24', '9999-12-31']
  const goals = Array.from({ length: 1000 }, (_, i) =>
    (i % 2 ? day : week)('goal ' + i, starts[i % 3], {
      repeat: repeats[i % 7],
      until: i % 5 ? null : '2026-12-01',
    }),
  )
  const began = performance.now()
  for (let i = 0; i < 7; i++) goalsOn(goals, 'day', addDays(today, i))
  expect(coming(goals).length).toBeGreaterThan(0)
  expect(performance.now() - began).toBeLessThan(500)
})
