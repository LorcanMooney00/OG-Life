import { describe, expect, it } from 'vitest'
import { toYmd } from './date'
import { readRepeat } from './writtenRepeat'

const read = (words: string, from = new Date(2026, 11, 24, 10, 10)) => {
  const { title, repeat, start } = readRepeat(words, from)
  return [title, repeat, start && toYmd(start)]
}
/** Each way to say it, beside what it comes to. */
const each = (ways: Record<string, string[]>) =>
  Object.entries(ways).flatMap(([repeat, all]) =>
    all.map((said) => [said, repeat]),
  )

describe('how often, among the words', () => {
  it.each(
    each({
      daily: ['every day', 'each day', 'daily', 'everyday', 'once a day'],
      weekdays: [
        ...['every weekday', 'every week day', 'on weekdays', 'weekdays'],
        ...['Mon-Fri', 'Mon – Fri', 'Monday to Friday'],
      ],
      weekends: ['every weekend', 'at weekends', 'weekends'],
      weekly: ['every week', 'each week', 'weekly', 'at least once a week'],
      biweekly: [
        ...['every other week', 'every second week', 'on alternate weeks'],
        ...['every 2 weeks', 'once every two weeks', 'every fortnight'],
        ...['fortnightly', 'biweekly', 'bi-weekly'],
      ],
      monthly: ['every month', 'monthly', 'once a month'],
    }),
  )('%s', (said, repeat) => {
    const often = [repeat, undefined]
    expect(read(`Mop ${said}`)).toEqual(['Mop', ...often])
    expect(read(`Mop, ${said.toUpperCase()}.`)).toEqual(['Mop.', ...often])
    expect(read(`Mop (${said}) with  Sam`)).toEqual(['Mop with Sam', ...often])
    expect(read(` ${said}: mop`)).toEqual([
      /^[A-Z]/.test(said) ? 'Mop' : 'mop',
      ...often,
    ])
  })

  it.each(
    each({
      weekly: [
        ...['every Tuesday', 'each tuesday', 'every Tue', 'every Tues'],
        ...['Tuesdays', 'on Tuesdays', 'every week on Tuesday'],
        ...['weekly on Tuesdays', 'Tuesday every week'],
      ],
      biweekly: [
        ...['every other tuesday', 'every second Tue', 'every 2nd Tuesday'],
        ...['on every other Tuesday', 'on alternate Tuesdays'],
        ...['Tuesday every 2 weeks', 'every 2 weeks on Tuesday'],
        ...['on Tuesdays every other week', 'fortnightly on a Tuesday'],
      ],
    }),
  )('%s, from the next one on', (said, repeat) => {
    const often = [repeat, '2026-12-29']
    expect(read(`our bins go out ${said}`)).toEqual([
      'our bins go out',
      ...often,
    ])
    expect(read(`Bins out ${said} with Sam`)).toEqual([
      'Bins out with Sam',
      ...often,
    ])
  })

  it.each([
    ['on the 1st of every month', '2027-01-01'],
    ['on the first of each month', '2027-01-01'],
    ['every month on the 15th', '2027-01-15'],
    ['monthly on the 24th', '2026-12-24'],
    ['every month on the 31', '2026-12-31'],
    ['every 1st of the month', '2027-01-01'],
  ])('%s', (said, start) => {
    expect(read(`Pay the rent ${said}`)).toEqual([
      'Pay the rent',
      'monthly',
      start,
    ])
  })

  it('counts the day it is written on, and waits for a real 31st', () => {
    expect(read('Swim every Thursday')[2]).toBe('2026-12-24')
    expect(read('Swim every Wednesday')[2]).toBe('2026-12-30')
    const february = new Date(2027, 1, 1)
    expect(read('Swim monthly on the 31st', february)[2]).toBe('2027-03-31')
  })

  it.each([
    ['Every other Tuesday is bin day', 'Bin day'],
    ['Bin day is every other Tuesday', 'Bin day'],
    ['Remember every Tuesday to ring Mam', 'Remember to ring Mam'],
    ['Football every Tuesday at 19:00', 'Football at 19:00'],
    ['Bins out, every other Tuesday, and hoover', 'Bins out, and hoover'],
    ['Put a wash on every Tuesday', 'Put a wash on'],
    ['Weekly shop on Tuesdays', 'Weekly shop'],
    ['Tuesday lunch at Mam’s every week', 'Tuesday lunch at Mam’s'],
    ['🗑️ every other Tuesday', '🗑️'],
    ['Pub quiz every Tuesday night', 'Pub quiz every Tuesday night'],
    [
      'Bins out Tuesday night every 2 weeks',
      'Bins out Tuesday night every 2 weeks',
    ],
  ])('takes no more than that out of "%s"', (words, title) => {
    const [left, , start] = read(words)
    expect([left, start]).toEqual([title, '2026-12-29'])
  })
  it('keeps the part of the day', () =>
    expect(read('Stretch every morning')).toEqual([
      'Stretch every morning',
      'daily',
      undefined,
    ]))

  it.each([
    'Every breath you take tickets',
    'Order weekly planner',
    'Monthly budget',
    'Buy Mondays dinner',
    'Dinner on Tuesday',
    'Tuesday lunch with Sam',
    'Monday',
    'Read 10 pages a day',
    'Gym 3 times a week',
    'Gym 3 times every week',
    'Gym twice weekly',
    'Walk nearly every day',
    'Walk every day except Sundays',
    'Wash hair every other day',
    'Water the cactus every 3 weeks',
    'Swim every other weekend',
    'Swim every 2 weekends',
    'Descale the kettle every other month',
    'Swim every Tuesday and Thursday',
    'Swim Tuesdays and Thursdays',
    'Swim Tue/Thu every week',
    'Pub quiz every second Tuesday of the month',
    'Pub quiz on the first Tuesday of every month',
    'Pub quiz every month on the 2nd Tuesday',
    'Pay the card on the 1st and 15th of every month',
    'Pay the card on the last day of every month',
    'Clean every week and mop every month',
    'Pack lunches for every weekday',
    'Every Tuesday',
    'Every morning!',
    '(every other week)',
    '',
  ])('leaves "%s" as it is', (words) => {
    expect(read(words)).toEqual([words, undefined, undefined])
  })

  it('is not held up by a very long line', () => {
    for (const again of ['every ', 'every other ', 'Tuesday, ', '1', '(', ' '])
      read('Bins ' + again.repeat(20_000) + 'x every other Tuesday')
  })
})
