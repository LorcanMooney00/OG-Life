import { describe, expect, it } from 'vitest'
import { toYmd } from './date'
import { readRepeat } from './writtenRepeat'

/** A Thursday. */
const today = new Date(2026, 11, 24, 10, 10)
const read = (words: string, from = today) => {
  const { title, repeat, start } = readRepeat(words, from)
  return [title, repeat, start && toYmd(start)]
}

describe('how often, among the words', () => {
  it.each([
    ['Stretch every day', 'Stretch', 'daily'],
    ['Every day stretch', 'Stretch', 'daily'],
    ['Stretch each day', 'Stretch', 'daily'],
    ['Read daily for 20 minutes', 'Read for 20 minutes', 'daily'],
    ['Daily: stretch', 'Stretch', 'daily'],
    ['Vitamins everyday', 'Vitamins', 'daily'],
    ['Vitamins once a day', 'Vitamins', 'daily'],
    ['Gym every weekday', 'Gym', 'weekdays'],
    ['Gym on weekdays', 'Gym', 'weekdays'],
    ['Gym Mon-Fri', 'Gym', 'weekdays'],
    ['Gym Mon – Fri', 'Gym', 'weekdays'],
    ['Gym (Monday to Friday)', 'Gym', 'weekdays'],
    ['Long walk every weekend', 'Long walk', 'weekends'],
    ['Long walk at weekends', 'Long walk', 'weekends'],
    ['Weekends: long walk', 'Long walk', 'weekends'],
    ['Water the plants every week', 'Water the plants', 'weekly'],
    ['Water the plants weekly', 'Water the plants', 'weekly'],
    ['Ring Mam at least once a week', 'Ring Mam', 'weekly'],
    ['Change the sheets every other week', 'Change the sheets', 'biweekly'],
    ['Change the sheets every second week', 'Change the sheets', 'biweekly'],
    ['Change the sheets every 2 weeks', 'Change the sheets', 'biweekly'],
    ['Change the sheets every two weeks', 'Change the sheets', 'biweekly'],
    ['Change the sheets, fortnightly', 'Change the sheets', 'biweekly'],
    ['Change the sheets every fortnight', 'Change the sheets', 'biweekly'],
    ['Change the sheets biweekly', 'Change the sheets', 'biweekly'],
    ['Change the sheets bi-weekly', 'Change the sheets', 'biweekly'],
    ['Change the sheets on alternate weeks', 'Change the sheets', 'biweekly'],
    ['Pay the rent every month', 'Pay the rent', 'monthly'],
    ['Pay the rent monthly', 'Pay the rent', 'monthly'],
    ['Pay the rent once a month', 'Pay the rent', 'monthly'],
    ['every  MONTH  pay the rent', 'pay the rent', 'monthly'],
  ])('%s', (words, title, repeat) => {
    expect(read(words)).toEqual([title, repeat, undefined])
  })

  it.each([
    [
      'our bins go out every other tuesday',
      'our bins go out',
      'biweekly',
      '2026-12-29',
    ],
    ['Bins out every second Tue', 'Bins out', 'biweekly', '2026-12-29'],
    ['Bins out every 2nd Tuesday', 'Bins out', 'biweekly', '2026-12-29'],
    ['Every other Tuesday bins out', 'Bins out', 'biweekly', '2026-12-29'],
    ['Bins out on every other Tuesday', 'Bins out', 'biweekly', '2026-12-29'],
    ['Bins out on alternate Tuesdays', 'Bins out', 'biweekly', '2026-12-29'],
    ['Bins out Tuesday every 2 weeks', 'Bins out', 'biweekly', '2026-12-29'],
    ['Bins out every 2 weeks on Tuesday', 'Bins out', 'biweekly', '2026-12-29'],
    [
      'Bins out every two weeks, on Tuesdays',
      'Bins out',
      'biweekly',
      '2026-12-29',
    ],
    [
      'Bins out on Tuesdays every other week',
      'Bins out',
      'biweekly',
      '2026-12-29',
    ],
    ['Bins out fortnightly on Tuesday', 'Bins out', 'biweekly', '2026-12-29'],
    ['Swim every Tuesday', 'Swim', 'weekly', '2026-12-29'],
    ['Swim every Tue with Sam', 'Swim with Sam', 'weekly', '2026-12-29'],
    ['Swim Tuesdays', 'Swim', 'weekly', '2026-12-29'],
    ['Swim on Tuesdays', 'Swim', 'weekly', '2026-12-29'],
    ['Tuesdays: swim', 'Swim', 'weekly', '2026-12-29'],
    ['Swim every week on Tuesday', 'Swim', 'weekly', '2026-12-29'],
    ['Swim weekly on Tuesdays', 'Swim', 'weekly', '2026-12-29'],
    ['Swim (every Weds)', 'Swim', 'weekly', '2026-12-30'],
    ['Swim every Thursday', 'Swim', 'weekly', '2026-12-24'],
    [
      'Pay the rent on the 1st of every month',
      'Pay the rent',
      'monthly',
      '2027-01-01',
    ],
    [
      'Pay the rent every month on the 1st',
      'Pay the rent',
      'monthly',
      '2027-01-01',
    ],
    [
      'Pay the rent monthly on the 24th',
      'Pay the rent',
      'monthly',
      '2026-12-24',
    ],
    [
      'Pay the rent every 15th of the month',
      'Pay the rent',
      'monthly',
      '2027-01-15',
    ],
    [
      'Back up the photos every month on the 31st',
      'Back up the photos',
      'monthly',
      '2026-12-31',
    ],
  ])('%s', (words, title, repeat, start) => {
    expect(read(words)).toEqual([title, repeat, start])
  })

  it.each([
    'Every breath you take tickets',
    'Order weekly planner',
    'Monthly budget',
    'Daily Mail',
    'Buy an everyday bag',
    'Read 10 pages a day',
    'Gym 3 times a week',
    'Gym 3 times every week',
    'Gym twice weekly',
    'Gym three times every week',
    'Water the cactus every 3 weeks',
    'Water the cactus every third week',
    'Wash hair every other day',
    'Wash hair every 2 days',
    'Swim every other weekend',
    'Descale the kettle every 2 months',
    'Descale the kettle every other month',
    'Descale the kettle bi-monthly',
    'Service the boiler every year',
    'Swim every Tuesday and Thursday',
    'Swim every Tuesday, Thursday and Saturday',
    'Swim Tuesdays and Thursdays',
    'Swim Tue/Thu every week',
    'Pub quiz every second Tuesday of the month',
    'Pub quiz on the first Tuesday of every month',
    'Last day of every month',
    'Team lunch last Friday of each month',
    'Clean every week and mop every month',
    'Stretch every day except Sunday',
    'Tuesday lunch with Sam',
    'Lunch with Sam on Tuesday',
    'Monday',
    'Every Tuesday',
    'daily',
    '(every other week)',
    'Every one of us',
    'Weekend away',
    'Weekday lunches',
    '',
  ])('leaves "%s" as it is', (words) => {
    expect(read(words)).toEqual([words, undefined, undefined])
  })
})
