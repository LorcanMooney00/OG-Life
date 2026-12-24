import { describe, expect, it } from 'vitest'
import { comingSoon } from './comingSoon'
import { parseYmd, toYmd } from './date'
import { newGoal, type Goal } from './goals'

const today = parseYmd('2026-12-24')
const goal = (title: string, start: string, changes: Partial<Goal> = {}) =>
  newGoal({ title, start, creator: 'me', kind: 'day', ...changes })
const coming = (...goals: Goal[]) =>
  comingSoon(goals, today).map(({ goal, date }) => [goal.title, toYmd(date)])

describe('the goals of the next two weeks', () => {
  it('has each of them once, soonest first', () => {
    expect(
      coming(
        goal('Bins out', '2026-12-15', { repeat: 'biweekly' }),
        goal('Long walk', '2026-12-05', { repeat: 'weekends' }),
        goal('Renew the passport', '2027-01-07'),
      ),
    ).toEqual([
      ['Long walk', '2026-12-26'],
      ['Bins out', '2026-12-29'],
      ['Renew the passport', '2027-01-07'],
    ])
  })

  it('leaves out what is on today, further away or already over', () => {
    expect(
      coming(
        goal('Water the plants', '2026-12-03', { repeat: 'weekly' }),
        goal('Book a holiday', '2027-01-08'),
        goal('Post the parcel', '2026-12-23'),
        goal('Choir', '2026-12-02', { repeat: 'weekly', until: '2026-12-29' }),
      ),
    ).toEqual([])
  })

  it('leaves out what is there every day and what has no day', () => {
    expect(
      coming(
        goal('Read', '2026-12-28', { repeat: 'daily' }),
        goal('Stretch', '2026-12-28', { repeat: 'weekdays' }),
        goal('Ring Mam', '2026-12-28', { kind: 'week' }),
        goal('Run 10 km', '2026-12-28', { kind: 'aim' }),
      ),
    ).toEqual([])
  })
})
